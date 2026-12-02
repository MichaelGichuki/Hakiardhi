import api from "../api/axios";
import type {
  InitiatedTransferResult,
  LandlorAprovalDto,
  LandOwnerDash,
  LandSearchReportResponse,
  ParcelDetailsDto,
  parcelDto,
  Request,
  TransferReportResponse,
  Uploadresponse,
  ValidateTamper,
} from "../types/parcels.type";

export const parcelRecords = {
  searchParcels: (search: string) =>
    api.get<parcelDto[]>("/parcelRecords", {
      params: {
        search,
      },
    }),
  getParcels: (id: string) =>
    api.get<ParcelDetailsDto>(`/parcelRecords/${encodeURIComponent(id)}`),
  getParcelTitle: (id: string) =>
    api.get<ParcelDetailsDto>(`/parcelRecords/title/${encodeURIComponent(id)}`),
  uploadSupportDocuments: (type: string, data: FormData) =>
    api.post<Uploadresponse>(`/parcelRecords/upload-support`, data, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      params: { type },
    }),
  initiateTransferPage: (data: InitiatedTransferResult) =>
    api.post(`/parcelRecords/trasfer`, data),
  checkTamper: (id: string) =>
    api.get<ValidateTamper>(
      `/parcelRecords/check-tamper/${encodeURIComponent(id)}`,
    ),
  myLandParcels: () =>
    api.get<ParcelDetailsDto[]>(
      `/parcelRecords/my-parcels`,
    ),
  landownerAprove: (data: LandlorAprovalDto) =>
    api.post("/parcelRecords/landowner-approval", {
      data: data
    }),
  registrarAproval: (data: LandlorAprovalDto) =>
    api.post("/parcelRecords/registrar-approval", {
      data: data
    }),
  verificationOfficerAproval: (data: LandlorAprovalDto) =>
    api.post("/parcelRecords/verification-Officer-approval", {
      data: data
    }),
  transferRequest: () =>
    api.get<Request[]>("/parcelRecords/request"),
  getSeatch: (id: string) =>
    api.get<LandSearchReportResponse>(`/parcelRecords/search-land-report/${encodeURIComponent(id)}`),
  getTransferReport: (id: string) =>
    api.get<TransferReportResponse>(`/parcelRecords/transfer-report/${encodeURIComponent(id)}`),
};
