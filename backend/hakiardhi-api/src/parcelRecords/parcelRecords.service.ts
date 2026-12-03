import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreateParcelDto,
  IncomingTransferPayload,
  InitiatedTransferResult,
  ParcelDetailsDto,
  parcelDto,
  TamperFieldDiff,
  TransferWorkflowStage,
  ValidateTamper,
  ValidateTamperDetails,
} from './parcelrecords.types.js';
import { FabricService } from '../fabric/fabric.service.js';
import { createHash, randomUUID } from 'node:crypto';
import { AuthService } from '../auth/auth.service.js';
import { Request } from '../commandCenter/commmandCenter.types.js';
import bcrypt from 'bcryptjs';

@Injectable()
export class ParcelRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fabric: FabricService,
    private readonly auth: AuthService,
  ) {}

  async CreateParcelRecord(data: CreateParcelDto) {
    var result = await this.prisma.$transaction(
      async (tx) => {
        const parcelId = (
          await tx.landParcels.create({
            data: {
              county: data.county,
              createdAt: new Date().toISOString(),
              isActive: true,
              lat: 0,
              log: 0,
              parcelNumber: data.parcelNumber,
              Size: data.size,
              tenure: data.tenure,
              updateAt: new Date().toISOString(),
              id: randomUUID(),
            },
            select: {
              id: true,
            },
          })
        ).id;

        const ownerShip = await tx.ownershipRecords.create({
          data: {
            id: randomUUID(),
            blockchainRecord: data.parcelNumber,
            createdAt: new Date().toISOString(),
            legerRefernce: '',
            registeredAt: data.registrationArea,
            sha256: this.computeCanonicalDigest({
              county: data.county,
              owner: data.ownerName,
              parcelNumber: data.parcelNumber,
              size: String(data.size),
              tenure: data.tenure,
              titleVersion: String(data.titleVersion),
            }),
            titleNumber: data.parcelNumber,
            titleVersionNumber: data.titleVersion,
            updateAt: new Date().toISOString(),
            landOwnerId: data.ownerId,
            landParcelId: parcelId,
          },
          select: {
            sha256: true,
            createdAt: true,
            updateAt: true,
          },
        });

        const res = await await this.fabric.initiateTile({
          county: data.county,
          docType: 'TitleRecord',
          owner: data.ownerName,
          ownerNationalIdHash: this.computeCanonicalDigest({
            county: data.county,
            owner: data.ownerName,
            parcelNumber: data.parcelNumber,
            size: String(data.size),
            tenure: data.tenure,
            titleVersion: String(data.titleVersion),
          }),
          parcelNumber: data.parcelNumber,
          recordHash: ownerShip.sha256,
          size: String(data.size),
          status: 'Active',
          tenuer: data.tenure,
          titleNumber: String(data.titleVersion),
          updatedAt: ownerShip.createdAt.toISOString(),
          updatedBy: ownerShip.updateAt.toISOString(),
          version: String(data.titleVersion),
        });

        return res;
      },
      {
        maxWait: 10000,
        timeout: 30000,
      },
    );

    return result;
  }

  async GenerateTitlte(id: string) {
    const isTamper = await this.IsTampered(id);
    console.log('Tamper check result:', isTamper.mismatchedFields);
    if (isTamper.isTampered) {
      throw new BadRequestException('Record is tampered, cannot generate title');
    }
    return await this.GetParcelRecord(id);
  }

  async GetParcelRecord(id: string): Promise<ParcelDetailsDto> {
    let a = await this.prisma.landParcels.findFirst({
      where: {
        parcelNumber: {
          equals: id,
          mode: 'insensitive',
        },
      },
      select: {
        id: true,
        parcelNumber: true,
        county: true,
        tenure: true,
        createdAt: true,
        Size: true,
        ownershipRecords: {
          select: {
            landParcel: {
              select: {
                tenure: true,
              },
            },
            landOwner: {
              select: {
                name: true,
                phoneNumber: true,
                registration: true,
              },
            },
            landOwnerId: true,
            titleNumber: true,
            titleVersionNumber: true,
            sha256: true,
            registeredAt: true,
            createdAt: true,
            updateAt: true,
          },
        },
      },
    });

    if (a == null) {
      throw new NotFoundException('record not found');
    }

    let p: ParcelDetailsDto = {
      bdRecord: true,
      blockchainTransaction: true,
      county: a?.county,
      ownerName: a?.ownershipRecords?.landOwner.name ?? '',
      parcelId: a?.id,
      parcelNumber: a?.parcelNumber,
      registrationDate: a?.createdAt,
      Sha: a.ownershipRecords?.sha256 ?? '',
      size: a?.Size,
      tenure:
        a?.ownershipRecords?.landParcel.tenure === 'Leasehold'
          ? 'Leasehold'
          : 'Freehold',
      titleVersion: String(a?.ownershipRecords?.titleVersionNumber ?? ''),
      ledgerConfirmed: true,
      ownerId: a.ownershipRecords?.landOwnerId ?? '',
      ownerReg: a.ownershipRecords?.landOwner.registration ?? '',
      ownerPhone: a.ownershipRecords?.landOwner.phoneNumber ?? '',
      registrationArea: a.ownershipRecords?.registeredAt ?? '',
      sha256: a.ownershipRecords?.sha256 ?? '',
      status: 'Active',
      createdAt: a.ownershipRecords?.createdAt ?? new Date(),
      updateAt: a.ownershipRecords?.updateAt ?? new Date(),
    };
    return p;
  }

  async SearchPercel(params: string): Promise<parcelDto[]> {
    const records = await this.prisma.landParcels.findMany({
      where: {
        parcelNumber: {
          contains: params,
          mode: 'insensitive',
        },
      },
      select: {
        parcelNumber: true,
        id: true,
        county: true,
        ownershipRecords: {
          select: {
            landOwner: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    const l = records.map<parcelDto>((value: any) => {
      return {
        parcelId: value.id,
        county: value.county,
        ownerName: value.ownershipRecords?.landOwner.name,
        parcelNumber: value.parcelNumber,
      };
    });

    return l;
  }

  async UpladSupportDocument(filename: string, documentType: string) {
    const document = await this.prisma.transferDocuments.create({
      data: {
        createdAt: new Date().toISOString(),
        documentHash: this.sha256(filename),
        documentType: documentType,
        fileName: filename,
        id: randomUUID(),
        isDeleted: false,
      },
      select: {
        id: true,
        documentHash: true,
        fileName: true,
      },
    });
    return document;
  }

    async hashPassword(password: string): Promise<string> {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(password, salt);
      return hash;
    }

  async Transfer(data: InitiatedTransferResult, sesseionId: string) {
    try {
      // Get actor before opening the transaction
      const actorId = await this.auth.getUserId(sesseionId);

      // Perform database operations atomically
      const result = await this.prisma.$transaction(
        async (tx) => {
          // 1. Find or create buyer
          let buyerLandOwner = await tx.landOwner.findFirst({
            where: {
              registration: data.buyerId,
            },
            select: {
              id: true,
            },
          });

          let buyerLandOwnerId = buyerLandOwner?.id;

          if (!buyerLandOwnerId) {
            const landowner = await tx.landOwner.create({
              data: {
                createdAt: new Date().toISOString(),
                name: data.buyerName,
                phoneNumber: data.buyerPhone,
                registration: data.buyerId,
                id: randomUUID(),
                updateAt: new Date().toISOString(),
              },
              select: {
                id: true,
              },
            });
            // create user record for the buyer
            const pass = await this.hashPassword("1234")
            await tx.user.create({
              data: {
                id: landowner.id,
                createdAt: new Date().toISOString(),
                email: data.buyerName.replace(/\s+/g, '').toLowerCase() + '@hakiardhi.com', // Generate email from buyer's name
                name: data.buyerName,
                role: 'LandOwner',
                password:  pass, // Hash the buyer's ID as password
              },
            });

            buyerLandOwnerId = landowner.id;
          }

          if (buyerLandOwnerId == data.parcel.ownerId) {
            throw new BadRequestException('Cant not be tranfered to owner');
          }

          // 2. Create transaction history
          const transRef =
            'TR-' + new Date().getFullYear() + new Date().getMilliseconds();
          const transaction = await tx.transactionHistory.create({
            data: {
              id: randomUUID(),
              action: 'Transfer',
              actorId,
              cost: 1500,
              createdAt: new Date(),
              refrerence: transRef,
              stage: 'INITIATED',
              transactionType: data.transferType,
              updateAt: new Date(),
              buyerId: buyerLandOwnerId,
              landOwnerId: data.parcel.ownerId,
              landParcelId: data.parcel.parcelId,
            },
            select: {
              id: true,
            },
          });

          const transId = transaction.id;

          // 3. Update supporting documents
          await Promise.all(
            data.documents.map((v) =>
              tx.transferDocuments.update({
                where: {
                  id: v.id,
                },
                data: {
                  trasnferId: transId,
                },
              }),
            ),
          );

          // 4. Create request logs
          const requestId = 'RQ-L-' + new Date().getMilliseconds();
          await tx.requestLogs.createMany({
            data: [
              {
                createdAt: new Date(),
                transactionId: transId,
                id: randomUUID(),
                updateat: new Date(),
                status: null,
                userId: data.parcel.ownerId,
                requestId: requestId,
              },
            ],
          });

          const result = {
            transId,
            parcelId: data.parcel.parcelNumber,
            titleVersion: data.parcel.titleVersion,
            sha: data.parcel.Sha,
            buyerId: data.buyerId,
          };
          // 5. Communicate with Fabric AFTER database transaction commits
          await this.fabric.initiateTransfer(
            result.transId,
            result.parcelId,
            result.titleVersion,
            this.computeCanonicalDigest({
              county: data.parcel.county,
              owner: data.parcel.ownerName,
              parcelNumber: data.parcel.parcelNumber,
              size: String(data.parcel.size),
              tenure: data.parcel.tenure,
              titleVersion: data.parcel.titleVersion,
            }),
            this.sha256(result.buyerId),
          );
        },
        {
          maxWait: 10000,
          timeout: 30000,
        },
      );

      return 'Transfer initiated';
    } catch (e) {
      console.error('Transfer failed:', e);

      throw new InternalServerErrorException(
        'An error occurred while initiating the transfer',
      );
    }
  }

  async Initialtitle(id: string) {
    try {
      const details = await this.GetParcelRecord(id);

      const result = await this.fabric.initiateTile({
        county: details.county,
        docType: 'TitleRecord',
        owner: details.ownerName,
        ownerNationalIdHash: this.computeCanonicalDigest({
          county: details.county,
          owner: details.ownerName,
          parcelNumber: details.parcelNumber,
          size: String(details.size),
          tenure: details.tenure,
          titleVersion: details.titleVersion,
        }),
        parcelNumber: details.parcelNumber,
        recordHash: details.sha256,
        size: String(details.size),
        status: details.status,
        tenuer: details.tenure,
        titleNumber: details.titleVersion,
        updatedAt: details.createdAt.toString(),
        updatedBy: details.createdAt.toString(),
        version: details.titleVersion,
      });

      return result;
    } catch (e) {
      console.log(e);
      throw new BadRequestException('An Error occured');
    }
  }

  async SyncToBlockchain() {
    var records = await this.prisma.ownershipRecords.findMany({
      select: {
        landParcel: {
          select: {
            parcelNumber: true,
          },
        },
      },
    });

    for (let index = 0; index < records.length; index++) {
      await this.Initialtitle(records[index].landParcel.parcelNumber);
    }

    return "Completed";
  }

  async GetBlockchainTitleRecord(id: string) {
    try {
      const res = await this.fabric.getTitleDetails(id);
      return res;
    } catch (e) {
      console.log(e);
      throw new BadRequestException('An error occured');
    }
  }

  async CheckTamper(id: string): Promise<ValidateTamper> {
    const dbRecord = await this.GetParcelRecord(id);
    const blockchainRecord = await this.fabric.getTitleDetails(id);

    return {
      anchorRecord: {
        anchoredSha256: blockchainRecord.recordHash,
        county: blockchainRecord.county,
        lastVerified: '',
        owner: blockchainRecord.owner,
        parcelNumber: blockchainRecord.parcelNumber,
        registrationArea: blockchainRecord.county,
        size: String(blockchainRecord.size),
        tenure: blockchainRecord.tenuer,
        titleVersion: blockchainRecord.version,
        txId: '',
      },
      bdRecord: {
        anchoredSha256: dbRecord.Sha,
        county: dbRecord.county,
        lastVerified: '',
        owner: dbRecord.ownerName,
        parcelNumber: dbRecord.parcelNumber,
        registrationArea: dbRecord.county,
        size: String(blockchainRecord.size),
        tenure: dbRecord.tenure,
        titleVersion: dbRecord.titleVersion,
        txId: '',
      },
    };
  }

  async IsTampered(id: string): Promise<ValidateTamperDetails> {
    const dbRecord = await this.GetParcelRecord(id);
    const blockchainRecord = await this.fabric.getTitleDetails(id);
    console.log('Blockchain Record:', blockchainRecord);
    console.log('Blockchain version:', blockchainRecord.version);
    console.log('DB version:', dbRecord.titleVersion);

    const anchorRecord = {
      anchoredSha256: blockchainRecord.recordHash ?? '',
      county: blockchainRecord.county ?? '',
      lastVerified: '',
      owner: blockchainRecord.owner ?? '',
      parcelNumber: blockchainRecord.parcelNumber ?? '',
      registrationArea: blockchainRecord.county ?? '',
      size: String(blockchainRecord.size ?? ''),
      tenure: blockchainRecord.tenuer ?? blockchainRecord.tenure ?? '',
      titleVersion: Number(blockchainRecord.version ?? 0),
      txId: '',
    };

    const bdRecord = {
      anchoredSha256: dbRecord.Sha ?? '',
      county: dbRecord.county ?? '',
      lastVerified: '',
      owner: dbRecord.ownerName ?? '',
      parcelNumber: dbRecord.parcelNumber ?? '',
      registrationArea: dbRecord.county ?? '',
      size: String(dbRecord.size ?? ''),
      tenure: dbRecord.tenure ?? '',
      titleVersion: Number(dbRecord.titleVersion ?? 0),
      txId: '',
    };

    // Exclude metadata fields that are empty/non-comparable here
    const fieldsToCompare: Array<keyof typeof anchorRecord> = [
      'anchoredSha256',
      'county',
      'owner',
      'parcelNumber',
      'registrationArea',
      'size',
      'tenure',
      'titleVersion',
    ];

    const mismatchedFields: TamperFieldDiff[] = [];

    for (const field of fieldsToCompare) {
      const chainVal = anchorRecord[field];
      const dbVal = bdRecord[field];

      const normalizedChain =
        typeof chainVal === 'string' ? chainVal.trim() : chainVal;
      const normalizedDb =
        typeof dbVal === 'string' ? dbVal.trim() : dbVal;

      if (normalizedChain !== normalizedDb) {
        mismatchedFields.push({
          field,
          blockchainValue: chainVal,
          dbValue: dbVal,
        });
      }
    }

    return {
      isTampered: mismatchedFields.length > 0,
      mismatchedFields,
      anchorRecord,
      bdRecord,
    };
  }

  async LandownerApproveTransfer(data: any) {
    console.log('Landowner approval data:', data);
    try {
      const result = await this.prisma.$transaction(
        async (tx) => {
          await tx.requestLogs.update({
            where: {
              id: data.data.requestId,
            },
            data: {
              status: data.data.rejected,
            },
          });
          if (data.data.rejected) {
            await tx.transactionHistory.update({
              where: {
                id: data.data.transferId,
              },
              data: {
                stage: 'LANDOWNER_REJECTED',
              },
            });
            return 'Rejected';
          }

          await tx.transactionHistory.update({
            where: {
              id: data.data.transferId,
            },
            data: {
              stage: 'LANDOWNER_CONFIRMED',
            },
          });
          // Add verification request
          const verificationOfficerId = (
            await tx.user.findFirst({
              where: {
                role: 'VerificationOfficer',
              },
              select: {
                id: true,
              },
            })
          )?.id;
          if (verificationOfficerId == undefined)
            throw new BadRequestException('Verfication noot found');

          const requestId = 'RQ-L-' + new Date().getMilliseconds();
          await tx.requestLogs.createMany({
            data: [
              {
                createdAt: new Date(),
                transactionId: data.data.transferId,
                id: randomUUID(),
                updateat: new Date(),
                status: null,
                userId: verificationOfficerId,
                requestId: requestId,
              },
            ],
          });

          return await this.fabric.confirmTransfer(
            data.data.transferId,
            !data.data.rejected,
            'WEB_PORTAL',
          );
        },
        {
          maxWait: 10000,
          timeout: 30000,
        },
      );
      return result;
    } catch (e) {
      console.log(e);
      throw new BadRequestException('Transfer not completed');
    }
  }

  async VerificationOfficerApproveTransfer(data: any) {
    try {
      const result = await this.prisma.$transaction(
        async (tx) => {
          await tx.requestLogs.update({
            where: {
              id: data.data.requestId,
            },
            data: {
              status: data.data.rejected,
            },
          });
          if (data.data.rejected) {
            await tx.transactionHistory.update({
              where: {
                id: data.data.transferId,
              },
              data: {
                stage: 'DOCUMENTS_REJECTED',
              },
            });
            return 'Rejected';
          }

          await tx.transactionHistory.update({
            where: {
              id: data.data.transferId,
            },
            data: {
              stage: 'DOCUMENTS_VERIFIED',
            },
          });
          // Add Registrar request
          const verificationOfficerId = (
            await tx.user.findFirst({
              where: {
                role: 'Registar',
              },
              select: {
                id: true,
              },
            })
          )?.id;
          if (verificationOfficerId == undefined)
            throw new BadRequestException('Verfication noot found');

          const requestId = 'RQ-L-' + new Date().getMilliseconds();
          await tx.requestLogs.createMany({
            data: [
              {
                createdAt: new Date(),
                transactionId: data.data.transferId,
                id: randomUUID(),
                updateat: new Date(),
                status: null,
                userId: verificationOfficerId,
                requestId: requestId,
              },
            ],
          });

          return await this.fabric.verifyTransfer(
            data.data.transferId,
            "Verified Docs"
          );
        },
        {
          maxWait: 10000,
          timeout: 30000,
        },
      );
      return result;
    } catch (e) {
      console.log(e);
      throw new BadRequestException('Transfer not completed');
    }
  }

  async GetLandownerParcels(refreshToken: string): Promise<ParcelDetailsDto[]> {
    const [sessionId, secret, ...extra] = refreshToken.split('.');

    if (!sessionId || !secret || extra.length > 0) {
      throw new BadRequestException('Invalid request');
    }

    const userId = (
      await this.prisma.session.findUnique({
        where: { id: sessionId },
        select: {
          user: {
            select: {
              id: true,
            },
          },
        },
      })
    )?.user.id;

    let a = await this.prisma.landParcels.findMany({
      where: {
        ownershipRecords: {
          landOwnerId: userId,
        },
      },
      select: {
        id: true,
        parcelNumber: true,
        county: true,
        tenure: true,
        createdAt: true,
        Size: true,
        ownershipRecords: {
          select: {
            landParcel: {
              select: {
                tenure: true,
              },
            },
            landOwner: {
              select: {
                name: true,
                phoneNumber: true,
                registration: true,
              },
            },
            landOwnerId: true,
            titleNumber: true,
            titleVersionNumber: true,
            sha256: true,
            registeredAt: true,
            createdAt: true,
            updateAt: true,
          },
        },
      },
    });

    var list = a.map<ParcelDetailsDto>((a) => ({
      bdRecord: true,
      blockchainTransaction: true,
      county: a?.county,
      ownerName: a?.ownershipRecords?.landOwner.name ?? '',
      parcelId: a?.id,
      parcelNumber: a?.parcelNumber,
      registrationDate: a?.createdAt,
      Sha: a.ownershipRecords?.sha256 ?? '',
      size: a?.Size,
      tenure:
        a?.ownershipRecords?.landParcel.tenure === 'Leasehold'
          ? 'Leasehold'
          : 'Freehold',
      titleVersion: a?.ownershipRecords?.titleNumber ?? '',
      ledgerConfirmed: true,
      ownerId: a.ownershipRecords?.landOwnerId ?? '',
      ownerReg: a.ownershipRecords?.landOwner.registration ?? '',
      ownerPhone: a.ownershipRecords?.landOwner.phoneNumber ?? '',
      registrationArea: a.ownershipRecords?.registeredAt ?? '',
      sha256: a.ownershipRecords?.sha256 ?? '',
      status: 'Active',
      createdAt: a.ownershipRecords?.createdAt ?? new Date(),
      updateAt: a.ownershipRecords?.updateAt ?? new Date(),
    }));

    return list;
  }

  async GetUserId(refreshToken: string): Promise<string> {
    const [sessionId, secret, ...extra] = refreshToken.split('.');

    if (!sessionId || !secret || extra.length > 0) {
      throw new BadRequestException('Invalid request');
    }

    const userId = (
      await this.prisma.session.findUnique({
        where: { id: sessionId },
        select: {
          user: {
            select: {
              id: true,
            },
          },
        },
      })
    )?.user.id;

    if (userId == undefined) throw new BadRequestException('Session invalid');

    return userId;
  }

  async TransferRequests(refreshToken: string): Promise<Request[]> {
    const userId = await this.GetUserId(refreshToken);

    const request = await this.prisma.requestLogs.findMany({
      where: {
        userId: {
          equals: userId,
        },
        status: {
          equals: null,
        },
      },
      select: {
        createdAt: true,
        id: true,
        transactionId: true,
        transaction: {
          select: {
            transactionType: true,
            landparcel: {
              select: {
                parcelNumber: true,
              },
            },
            buyer: {
              select: {
                name: true,
              },
            },
            actor: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    const r = request.map<Request>((value) => ({
      applicationDate: value.createdAt,
      parcelNumber: value.transaction.landparcel.parcelNumber,
      ProposedBy: value.transaction.actor.name ?? '',
      requestId: value.id,
      transactionType: value.transaction.transactionType,
      transferId: value.transactionId,
      buyer: value.transaction.buyer.name,
    }));

    return r;
  }

  async LandSearch(rawParcel: string) {
    try {
      if (rawParcel == '') {
        throw new BadRequestException();
      }

      const parcel = await this.prisma.landParcels.findFirst({
        where: { parcelNumber: { equals: rawParcel, mode: 'insensitive' } },
        include: {
          parcelOrigin: {
            select: {
              id: true,
              parcelNumber: true,
              Size: true,
              county: true,
            },
          },
          ownershipRecords: {
            include: {
              landOwner: {
                select: {
                  id: true,
                  name: true,
                  registration: true,
                  phoneNumber: true,
                },
              },
              updateBy: {
                select: {
                  id: true,
                  name: true,
                  role: true,
                },
              },
            },
          },
          inspectionLogs: {
            orderBy: { checkedAt: 'desc' },
            take: 1,
          },
          transactionHistories: {
            orderBy: { createdAt: 'desc' },
            take: 5,
            include: {
              landOwner: { select: { name: true, registration: true } },
              buyer: { select: { name: true, registration: true } },
            },
          },
        },
      });

      if (!parcel) {
        throw new NotFoundException(
          'No parcel record found matching the search criteria.',
        );
      }

      const latestInspection = parcel.inspectionLogs[0] ?? null;
      const ownership = parcel.ownershipRecords;

      return {
        reportType: 'LAND_SEARCH_REPORT',
        generatedAt: new Date().toISOString(),
        parcel: {
          id: parcel.id,
          parcelNumber: parcel.parcelNumber,
          size: parcel.Size,
          county: parcel.county,
          tenure: parcel.tenure,
          coordinates: {
            lat: parcel.lat,
            lng: parcel.log,
          },
          isActive: parcel.isActive,
          originParcel: parcel.parcelOrigin
            ? {
                id: parcel.parcelOrigin.id,
                parcelNumber: parcel.parcelOrigin.parcelNumber,
                size: parcel.parcelOrigin.Size,
                county: parcel.parcelOrigin.county,
              }
            : null,
        },
        ownership: ownership
          ? {
              titleNumber: ownership.titleNumber,
              titleVersionNumber: ownership.titleVersionNumber,
              registeredAt: ownership.registeredAt,
              ledgerReference: ownership.legerRefernce,
              blockchainRecord: ownership.blockchainRecord,
              sha256: ownership.sha256,
              owner: ownership.landOwner,
              lastUpdatedBy: ownership.updateBy,
            }
          : null,
        integrity: latestInspection
          ? {
              verdict: latestInspection.verdict,
              checkedAt: latestInspection.checkedAt,
              changedFields: latestInspection.changedFeilds,
              digest: latestInspection.digest,
            }
          : null,
        recentTransactions: parcel.transactionHistories.map((tx) => ({
          id: tx.id,
          reference: tx.refrerence,
          transactionType: tx.transactionType,
          stage: tx.stage,
          action: tx.action,
          cost: tx.cost,
          fromOwner: tx.landOwner.name,
          toBuyer: tx.buyer.name,
          createdAt: tx.createdAt,
        })),
      };
    } catch (err) {
      console.error('Error generating land search report:', err);
      throw new BadRequestException('Failed to generate land search report.');
    }
  }

  async TrasferHistory(rawParcel: string) {
    try {
      // const rawRef = typeof req.query.reference === 'string' ? req.query.reference.trim() : ''
      // const rawParcel = typeof req.query.parcelNumber === 'string' ? req.query.parcelNumber.trim().toUpperCase() : ''

      if ((rawParcel = '')) {
        throw new BadRequestException(
          'Provide either reference or parcelNumber query parameter.',
        );
      }

      const transfer = await this.prisma.transactionHistory.findFirst({
        where: {
          landparcel: {
            parcelNumber: { equals: rawParcel, mode: 'insensitive' },
          },
        },
        orderBy: { createdAt: 'desc' },
        include: {
          landparcel: {
            include: {
              ownershipRecords: {
                select: {
                  titleNumber: true,
                  titleVersionNumber: true,
                  sha256: true,
                  legerRefernce: true,
                },
              },
            },
          },
          landOwner: {
            select: {
              id: true,
              name: true,
              registration: true,
              phoneNumber: true,
            },
          },
          buyer: {
            select: {
              id: true,
              name: true,
              registration: true,
              phoneNumber: true,
            },
          },
          actor: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          },
          transferDocuments: {
            where: { isDeleted: false },
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              documentType: true,
              fileName: true,
              documentHash: true,
              createdAt: true,
            },
          },
          requestLogs: {
            orderBy: { createdAt: 'desc' },
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  role: true,
                },
              },
            },
          },
        },
      });

      if (!transfer) {
        throw new BadRequestException(
          'No transfer record found for the given reference or parcel.',
        );
      }

      return {
        reportType: 'TRANSFER_REPORT',
        generatedAt: new Date().toISOString(),
        transfer: {
          id: transfer.id,
          reference: transfer.refrerence,
          transactionType: transfer.transactionType,
          stage: transfer.stage,
          action: transfer.action,
          cost: transfer.cost,
          createdAt: transfer.createdAt,
          updatedAt: transfer.updateAt,
        },
        parcel: {
          id: transfer.landparcel.id,
          parcelNumber: transfer.landparcel.parcelNumber,
          size: transfer.landparcel.Size,
          county: transfer.landparcel.county,
          tenure: transfer.landparcel.tenure,
          isActive: transfer.landparcel.isActive,
          title: transfer.landparcel.ownershipRecords,
        },
        parties: {
          transferor: transfer.landOwner,
          transferee: transfer.buyer,
          initiatedBy: transfer.actor,
        },
        documents: transfer.transferDocuments,
        consentAndRequests: transfer.requestLogs.map((log) => ({
          id: log.id,
          requestId: log.requestId,
          status: log.status, // true = approved, false = rejected, null = pending
          requestedBy: log.user,
          createdAt: log.createdAt,
          updatedAt: log.updateat,
        })),
      };
    } catch (err) {
      console.error('Error generating transfer report:', err);
      throw new BadRequestException('Failed to generate transfer report.');
    }
  }

  async RegistarApproval(data: any) {
    try {
      const result = await this.prisma.$transaction(
        async (tx) => {
          await tx.requestLogs.update({
            where: {
              id: data.data.requestId,
            },
            data: {
              status: data.data.rejected,
            },
          });
          if (data.data.rejected) {
            await tx.transactionHistory.update({
              where: {
                id: data.data.transferId,
              },
              data: {
                stage: 'REGISTRAR_REJECTED',
              },
            });
            return 'Rejected';
          }

          const oldRecord = await tx.transactionHistory.update({
            where: {
              id: data.data.transferId,
            },
            data: {
              stage: 'APPROVED',
            },
            select: {
              landparcel: {
                select: {
                  id: true,
                  county: true,
                  Size: true,
                  parcelNumber: true,
                  tenure: true,
                  ownershipRecords: {
                    select: {
                      id: true,
                      registeredAt: true,
                      titleVersionNumber: true,
                      landOwner: {
                        select: {
                          id: true,
                          name: true,
                        },
                      },
                    },
                  },
                },
              },
              buyerId: true,
              buyer: {
                select: {
                  name: true,
                },
              },
            },
          });

          // old record hash
          const oldHash = this.computeCanonicalDigest({
            county: oldRecord.landparcel.county,
            owner: oldRecord.landparcel.ownershipRecords?.landOwner.name ?? '',
            parcelNumber: oldRecord.landparcel.parcelNumber,
            size: String(oldRecord.landparcel.Size),
            tenure: oldRecord.landparcel.tenure,
            titleVersion: String(
              oldRecord.landparcel.ownershipRecords?.titleVersionNumber,
            ),
          });

          console.log(oldRecord)

          // delete old ownership
          await tx.ownershipRecords.delete({
            where: {
              id: oldRecord.landparcel.ownershipRecords?.id
            }
          })

          // new ownership
          const newParcel = 'KJD/LOI/' + new Date().getMilliseconds();
          const newRecord = await tx.ownershipRecords.create({
            data: {
              id: randomUUID(),
              blockchainRecord: newParcel,
              createdAt: new Date().toISOString(),
              legerRefernce: '',
              registeredAt:
                oldRecord.landparcel.ownershipRecords?.registeredAt ?? '',
              sha256: this.computeCanonicalDigest({
                county: oldRecord.landparcel.county,
                owner: oldRecord.buyer.name,
                parcelNumber: newParcel,
                size: String(oldRecord.landparcel.Size),
                tenure: oldRecord.landparcel.tenure,
                titleVersion: String(
                  oldRecord.landparcel.ownershipRecords?.titleVersionNumber ??
                    0 + 1,
                ),
              }),
              titleNumber: newParcel,
              titleVersionNumber:
                oldRecord.landparcel.ownershipRecords?.titleVersionNumber ??
                0 + 1,
              updateAt: new Date().toISOString(),
              landOwnerId: oldRecord.buyerId,
              landParcelId: oldRecord.landparcel.id,
            },
            select: {
              sha256: true,
              createdAt: true,
              updateAt: true,
              titleVersionNumber: true,
              landParcel: {
                select: {
                  county: true,
                  Size: true,
                  tenure: true,
                },
              },
              landOwner: {
                select: {
                  name: true,
                },
              },
            },
          });

          // new RecordHash
          const newRecordHash = this.computeCanonicalDigest({
            county: newRecord.landParcel.county,
            owner: newRecord.landOwner.name,
            parcelNumber: newParcel,
            size: String(newRecord.landParcel.Size),
            tenure: newRecord.landParcel.tenure,
            titleVersion: String(newRecord.titleVersionNumber),
          });

          await this.fabric.approveTransfer(
            data.data.transferId,
            newParcel,
            newRecordHash,
            newRecord.landOwner.name,
            String(newRecord.landParcel.Size),
            newRecord.landParcel.tenure,
          );
          return 'Transfer completed';
        },
        {
          maxWait: 10000,
          timeout: 30000,
        },
      );
      return result;
    } catch (e) {
      console.log(e);
      throw new BadRequestException('Transfer not completed');
    }
  }

  async getIncomingTransfer(refreshToken: string): Promise<IncomingTransferPayload[]> {
    const userId = await this.GetUserId(refreshToken);

    const transfer = await this.prisma.requestLogs.findMany({
      where: {
        userId: userId,
        status: null, // Only pending requests
      },
      select: {
        id: true,
        createdAt: true,
        transactionId: true,
        requestId: true,
        transaction:{
          select: {
        id: true,
        transactionType: true,
        stage: true,
        createdAt: true,
        landparcel: {
          select: {
            parcelNumber: true,
          },
        },
        buyer: {
          select: {
            name: true,
          },
        },
      }
        }
      },
    });


    return transfer.map<IncomingTransferPayload>((value) => ({
      requestId: value.id,
      requestCode: value.requestId,
      transferId: value.transactionId,
      parcelNumber: value.transaction.landparcel?.parcelNumber ?? '',
      ProposedBy: value.transaction.buyer?.name ?? '',
      transactionType: value.transaction.transactionType ?? 'Sale / Title Transfer',
      applicationDate: value.createdAt.toISOString(),
      workflowStatus: value.transaction.stage as TransferWorkflowStage,
    }))
  }

  sha256(value: string): string {
    return createHash('sha256').update(value, 'utf8').digest('hex');
  }

  computeCanonicalDigest(record: {
    parcelNumber: string;
    owner: string;
    size: string;
    county: string;
    tenure: string;
    titleVersion: string;
  }): string {
    const canonical = [
      record.parcelNumber.trim().toUpperCase(),
      record.owner.trim(),
      record.size.trim(),
      record.county.trim(),
      record.tenure.trim(),
      record.titleVersion.trim(),
    ].join('|');

    return createHash('sha256').update(canonical, 'utf8').digest('hex');
  }
}
