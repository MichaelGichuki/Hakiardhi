export type ParcelDetailsDto = {
    parcelId: string;
    parcelNumber: string;
    county: string;
    tenure: 'Freehold' | 'Leasehold';
    registrationDate: Date;
    size: number;
    ownerName: string;
    ownerReg: string;
    bdRecord: Boolean;
    Sha: string;
    blockchainTransaction: Boolean;
    titleVersion: string;
    ownerId: string;
    ownerPhone: string;
    registrationArea: string;
    status: string;
    sha256: string;
    ledgerConfirmed: boolean;
    createdAt: Date;
    updateAt: Date;
}

export type CreateParcelDto = {
    parcelNumber: string;
    ownerId: string;
    county: string;
    tenure: 'Freehold' | 'Leasehold';
    size: number;
    titleVersion: number;
    ownerName: string;
    registrationArea: string;
}

export type parcelDto = {
    parcelId: string;
    parcelNumber: string;
    county: string;
    ownerName: string;
    size?: number;
}

export type TransferType = 'Sale / Transfer' | 'Subdivision' | 'Succession / Transmission' | 'Charge / Leasehold Assignment'

export interface SupportingDocument {
  id: string
  docType: string
  fileName: string
  fileSizeLabel: string
  hashPreview: string
  verified: boolean
}

export interface InitiatedTransferResult {
  reference: string
  initiatedAt: string
  officerName: string
  registryOffice: string
  parcel: ParcelDetailsDto
  transferType: TransferType
  buyerName: string
  buyerId: string
  buyerPhone: string
  considerationKes: string
  consentChannel: 'Landowner Portal' | 'USSD (*483*55#)' | 'Both (Portal + USSD)'
  documents: SupportingDocument[]
  payloadDigest: string
  txId: string
}

export enum TitleStatus {
  ACTIVE = 'ACTIVE',
  UNDER_TRANSFER = 'UNDER_TRANSFER',
  SUPERSEDED = 'SUPERSEDED',
  REVOKED = 'REVOKED'
}

export interface TitleRecordOnChain {
  docType: 'TitleRecord';
  parcelNumber: string;
  titleNumber: string;
  version: string;
  recordHash: string;
  ownerNationalIdHash: string;
  owner: string;
  size: string;
  county: string;
  tenuer: string;
  status: string;
  activeTransferId?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface ParcelIntegrityRecord {
  parcelNumber: string;
  owner: string;
  size: string;
  county: string;
  registrationArea: string;
  tenure: "Freehold" | "Leasehold";
  titleVersion: string;
  lastVerified: string;
  anchoredSha256: string;
  txId: string;
}

export type ValidateTamper = {
  bdRecord: ParcelIntegrityRecord;
  anchorRecord: ParcelIntegrityRecord;
}

export type LandlorAprovalDto = {
  transferId: string;
  requestId: string;
  rejected: boolean;
  method: 'WEB_PORTAL' | 'USSD'
}
export interface TamperFieldDiff {
  field: string;
  blockchainValue: string | number;
  dbValue: string | number;
}

export interface ValidateTamperDetails {
  isTampered: boolean;
  mismatchedFields: TamperFieldDiff[];
  anchorRecord: {
    anchoredSha256: string;
    county: string;
    lastVerified: string;
    owner: string;
    parcelNumber: string;
    registrationArea: string;
    size: string;
    tenure: string;
    titleVersion: number;
    txId: string;
  };
  bdRecord: {
    anchoredSha256: string;
    county: string;
    lastVerified: string;
    owner: string;
    parcelNumber: string;
    registrationArea: string;
    size: string;
    tenure: string;
    titleVersion: number;
    txId: string;
  };
}

export type TransferWorkflowStage =
  | 'INITIATED'
  | 'LANDOWNER_CONFIRMED'
  | 'DOCUMENTS_VERIFIED'
  | 'DOCUMENTS_REJECTED'
  | 'APPROVED'
  | 'REGISTRAR_REJECTED'
  | 'LANDOWNER_REJECTED';

export interface IncomingTransferPayload {
  requestId: string;
  requestCode: string;
  transferId: string;
  parcelNumber: string;
  ProposedBy: string;
  transactionType: string;
  applicationDate: string;
  workflowStatus: TransferWorkflowStage;
}