export type parcelDto = {
    parcelId: string;
    parcelNumber: string;
    county: string;
    ownerName: string;
    size?: number
}

export type ParcelDetailsDto = {
    parcelId: string;
    parcelNumber: string;
    county: string;
    tenure: 'Freehold' | 'Leasehold';
    registrationDate: Date;
    size: number;
    ownerName: string;
    bdRecord: Boolean;
    ownerReg: string;
    Sha: string;
    blockchainTransaction: Boolean;
    titleVersion: string;
    ownerId: string;
    ownerPhone: string;
    registrationArea: string;
    status: string;
    sha256: string;
    ledgerConfirmed: boolean;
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

export interface Uploadresponse {
  id : string;
  documentHash : string;
  fileName : string;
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

export type Request = {
  requestId: string;
  transferId: string;
  parcelNumber: string;
  ProposedBy: string;
  transactionType: string;
  applicationDate: Date;
  buyer: string;
}

export type LandOwnerDash = {
  properties: number;
  incommingRequest: number;
  completedRequest: number;
  propertyList: parcelDto[];
  request: Request[]
}

export type TransactionHistory = {
  timestamp: Date;
  actor: string;
  action: string;
  reference: string;
  transactionsId: string;
  status: string;
}

export type AuditDash = {
  ledgerTransactions: number;
  currentBlock: number;
  networkPeers: number;
  integrityIssues: number;
  request: Request[]
}

export type LandlorAprovalDto = {
  transferId: string;
  requestId: string;
  rejected: boolean;
  method: 'WEB_PORTAL' | 'USSD'
}

export interface LandSearchReportResponse {
  reportType: 'LAND_SEARCH_REPORT'
  generatedAt: string
  parcel: {
    id: string
    parcelNumber: string
    size: number
    county: string
    tenure: string
    coordinates: {
      lat: number
      lng: number
    }
    isActive: boolean
    originParcel: {
      id: string
      parcelNumber: string
      size: number
      county: string
    } | null
  }
  ownership: {
    titleNumber: string
    titleVersionNumber: number
    registeredAt: string
    ledgerReference: string
    blockchainRecord: string
    sha256: string
    owner: {
      id: string
      name: string
      registration: string
      phoneNumber: string
    }
    lastUpdatedBy: {
      id: string
      name: string | null
      role: string
    } | null
  } | null
  integrity: {
    verdict: string
    checkedAt: string
    changedFields: string | null
    digest: string
  } | null
  recentTransactions: Array<{
    id: string
    reference: string
    transactionType: string
    stage: string
    action: string
    cost: number
    fromOwner: string
    toBuyer: string
    createdAt: string
  }>
}

export interface TransferReportResponse {
  reportType: 'TRANSFER_REPORT'
  generatedAt: string
  transfer: {
    id: string
    reference: string
    transactionType: string
    stage: string
    action: string
    cost: number
    createdAt: string
    updatedAt: string
  }
  parcel: {
    id: string
    parcelNumber: string
    size: number
    county: string
    tenure: string
    isActive: boolean
    title: {
      titleNumber: string
      titleVersionNumber: number
      sha256: string
      legerRefernce: string
    } | null
  }
  parties: {
    transferor: {
      id: string
      name: string
      registration: string
      phoneNumber: string
    }
    transferee: {
      id: string
      name: string
      registration: string
      phoneNumber: string
    }
    initiatedBy: {
      id: string
      name: string | null
      email: string
      role: string
    }
  }
  documents: Array<{
    id: string
    documentType: string
    fileName: string
    documentHash: string
    createdAt: string
  }>
  consentAndRequests: Array<{
    id: string
    requestId: string
    status: boolean | null
    requestedBy: {
      id: string
      name: string | null
      role: string
    }
    createdAt: string
    updatedAt: string
  }>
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
  transferId: string;
  parcelNumber: string;
  requestCode: string;
  ProposedBy: string;
  transactionType: string;
  applicationDate: string;
  workflowStatus: TransferWorkflowStage;
}