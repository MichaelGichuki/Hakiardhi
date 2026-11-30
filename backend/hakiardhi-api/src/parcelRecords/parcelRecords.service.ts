import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CreateParcelDto,
  InitiatedTransferResult,
  LandlorAprovalDto,
  ParcelDetailsDto,
  parcelDto,
  ValidateTamper,
} from './parcelrecords.types.js';
import { FabricService } from '../fabric/fabric.service.js';
import { createHash, randomUUID } from 'node:crypto';
import { AuthService } from '../auth/auth.service.js';
import { Request } from '../commandCenter/commmandCenter.types.js';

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
      titleVersion: a?.ownershipRecords?.titleNumber ?? '',
      ledgerConfirmed: true,
      ownerId: a.ownershipRecords?.landOwnerId ?? '',
      ownerReg: a.ownershipRecords?.landOwner.registration ?? '',
      ownerPhone: a.ownershipRecords?.landOwner.phoneNumber ?? '',
      registrationArea: a.ownershipRecords?.registeredAt ?? '',
      sha256: a.ownershipRecords?.sha256 ?? '',
      status: 'Acive',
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

            buyerLandOwnerId = landowner.id;
          }

          // 2. Create transaction history
          const transaction = await tx.transactionHistory.create({
            data: {
              id: randomUUID(),
              action: 'Transfer',
              actorId,
              cost: 0,
              createdAt: new Date(),
              refrerence: `TR-${new Date().getFullYear}-${new Date().getMilliseconds()}`,
              stage: 'LandOwnerApproval',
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
          await tx.requestLogs.createMany({
            data: [
              {
                createdAt: new Date(),
                transactionId: transId,
                id: randomUUID(),
                updateat: new Date(),
                status: null,
                userId: data.parcel.ownerId,
                requestId: transaction.id,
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
            result.sha,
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

    console.log(blockchainRecord);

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

  async LandownerApproveTransfer(data: LandlorAprovalDto) {
    try {
      await this.prisma.requestLogs.update({
        where: {
          id: data.requestId,
        },
        data: {
          status: data.rejected,
        },
      });
      if (data.rejected) {
        await this.prisma.transactionHistory.update({
          where: {
            id: data.transferId,
          },
          data: {
            stage: 'Rejected By Landowner',
          },
        });
        return 'Rejected';
      }
      return await this.fabric.confirmTransfer(data.transferId);
    } catch (e) {
      console.log(e);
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
      status: 'Acive',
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
                name: true
              }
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
      buyer: value.transaction.buyer.name
    }));

    return r;
  }

  async LandSearch (rawParcel: string){
  try {

    if (rawParcel == "") {
      throw new BadRequestException()
    }

    const parcel = await this.prisma.landParcels.findFirst({
      where:{ parcelNumber: { equals: rawParcel, mode: 'insensitive' } },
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
    })

    if (!parcel) {
      throw new NotFoundException('No parcel record found matching the search criteria.')
    }

    const latestInspection = parcel.inspectionLogs[0] ?? null
    const ownership = parcel.ownershipRecords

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
      recentTransactions: parcel.transactionHistories.map(tx => ({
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
    }
  } catch (err) {
    console.error('Error generating land search report:', err)
    throw new BadRequestException('Failed to generate land search report.');
  }
}

async TrasferHistory (rawParcel: string){
  try {
    // const rawRef = typeof req.query.reference === 'string' ? req.query.reference.trim() : ''
    // const rawParcel = typeof req.query.parcelNumber === 'string' ? req.query.parcelNumber.trim().toUpperCase() : ''

    if (rawParcel = "") {
      throw new BadRequestException('Provide either reference or parcelNumber query parameter.')
    }

    const transfer = await this.prisma.transactionHistory.findFirst({
      where: { landparcel: { parcelNumber: { equals: rawParcel, mode: 'insensitive' } } },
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
    })

    if (!transfer) {
      throw new BadRequestException('No transfer record found for the given reference or parcel.')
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
      consentAndRequests: transfer.requestLogs.map(log => ({
        id: log.id,
        requestId: log.requestId,
        status: log.status, // true = approved, false = rejected, null = pending
        requestedBy: log.user,
        createdAt: log.createdAt,
        updatedAt: log.updateat,
      })),
    }
  } catch (err) {
    console.error('Error generating transfer report:', err)
    throw new BadRequestException('Failed to generate transfer report.')
  }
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
