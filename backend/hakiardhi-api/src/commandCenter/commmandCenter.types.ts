import { parcelDto } from "../parcelRecords/parcelrecords.types.js";

export type CommandCenterResponse = {
    dashDetails : DashdetailsDto;
    processQueue: ProcessQueueDetails[],
    logs: logDetails[]
}

export type DashdetailsDto = {
    pendingtransfers : number;
    verifiedParecels : number;
    awaitingOwnerConcent : number;
    completedToday : number;
}

export type ProcessQueueDetails = {
    refernce: string;
    parcel: string;
    stage: string;
    priority: string;
}

export type logDetails = {
    log: string;
    refernce: string;
    role: string;
    time: string;
    status: string;
}

export type AuditDash = {
  ledgerTransactions: number;
  currentBlock: number;
  networkPeers: number;
  integrityIssues: number;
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

export type LandOwnerDash = {
  properties: number;
  incommingRequest: number;
  completedRequest: number;
  propertyList: parcelDto[];
  request: Request[]
}


export type Request = {
  requestId: string;
  transferId: string;
  parcelNumber: string;
  buyer: string;
  ProposedBy: string;
  transactionType: string;
  applicationDate: Date;
}

