import React, { useState } from "react";
import { Check, X } from "lucide-react";
import { Card } from "./Card";
import { Badge } from "./Badge";
import type { IncomingTransferPayload, LandlorAprovalDto, TransferWorkflowStage } from "../types/parcels.type";
import { parcelRecords } from "../service/parcels";


const TRANSFER_STAGES: Array<{ key: Exclude<TransferWorkflowStage, "LANDOWNER_REJECTED">; label: string }> = [
  { key: "INITIATED", label: "1. Initiated" },
  { key: "LANDOWNER_CONFIRMED", label: "2. Landowner consent" },
  { key: "DOCUMENTS_VERIFIED", label: "3. Docs verified" },
  { key: "APPROVED", label: "4. Registrar approved" },
];



export const IncomingTransferCard: React.FC<{ value: IncomingTransferPayload }> = ({ value }) => {

  const [stage, setStage] = useState<TransferWorkflowStage>(value.workflowStatus);
  const [loading, setLoading] = useState(false);
  const [loadingReject, setLoadingReject] = useState(false);

  const isRejected = stage === "LANDOWNER_REJECTED";
  const isConfirmed =
    stage === "LANDOWNER_CONFIRMED" ||
    stage === "DOCUMENTS_VERIFIED" ||
    stage === "APPROVED";
  const awaitsLandownerAction = stage === "INITIATED";

  const currentStageIndex = TRANSFER_STAGES.findIndex((s) =>
    stage === "LANDOWNER_REJECTED" ? s.key === "INITIATED" : s.key === stage
  );

  const badgeTone = isRejected ? "red" : isConfirmed ? "green" : "amber";
  const badgeText = isRejected
    ? "Rejected"
    : stage === "APPROVED"
    ? "Approved"
    : stage === "DOCUMENTS_VERIFIED"
    ? "Docs verified"
    : stage === "LANDOWNER_CONFIRMED"
    ? "Consent confirmed"
    : "Action required";

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("en-KE", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

    const handleApproval = async (data: LandlorAprovalDto) => {
      try {
        if(data.rejected){
          setLoadingReject(true)
        } else{
          setLoading(true)
        }
        await parcelRecords.landownerAprove(data);
        setStage(data.rejected ? "LANDOWNER_REJECTED" : "LANDOWNER_CONFIRMED");
       
  
      } catch (e) {
        console.log(e);
      } finally{
        if(data.rejected){
          setLoadingReject(false)
        } else{
          setLoading(false)
        }
      }
    }

  return (
    <Card className="section-gap request-card">
      <div className="card-heading">
        <h3>Incoming transfer request</h3>
        <Badge tone={badgeTone}>{badgeText}</Badge>
      </div>

      <h2 className="record-title">{value.requestCode}</h2>

      {/* Transfer Stage / Level Indicator */}
      <div className="transfer-stages" aria-label="Transfer progress stages">
        {TRANSFER_STAGES.map((item, idx) => {
          const isCompleted = !isRejected && idx <= currentStageIndex;
          const isCurrent = !isRejected && idx === currentStageIndex;

          return (
            <div
              key={item.key}
              className={`stage-step ${isCompleted ? "done" : ""} ${
                isCurrent ? "current" : ""
              } ${isRejected && idx === 0 ? "rejected" : ""}`}
            >
              <span className="stage-dot">{idx + 1}</span>
              <span className="stage-label">{item.label}</span>
            </div>
          );
        })}
      </div>

      <div className="record-grid">
        <div>
          <span>Parcel</span>
          <b>{value.parcelNumber}</b>
        </div>
        <div>
          <span>Proposed buyer</span>
          <b>{value.ProposedBy}</b>
        </div>
        <div>
          <span>Transaction</span>
          <b>{value.transactionType}</b>
        </div>
        <div>
          <span>Application date</span>
          <b>{formatDate(value.applicationDate)}</b>
        </div>
      </div>

      <p className="muted">
        Review this request carefully. Approving authorizes the transfer to
        continue; it does not bypass legal verification or registrar approval.
      </p>

      {isRejected ? (
        <div className="decision-message rejected">
          ✕ Transfer rejected at Landowner stage. The workflow is stopped; no
          title version can be minted.
        </div>
      ) : !awaitsLandownerAction ? (
        <div className="decision-message approved">
          ✓ Landowner consent confirmed. Current level:{" "}
          <b>{TRANSFER_STAGES[currentStageIndex]?.label}</b>.
        </div>
      ) : (
        <div className="button-row">
          <button
            type="button"
            className="btn primary"
            disabled={loading || loadingReject}
            onClick={() => handleApproval({
                      rejected: false,
                      requestId: value.requestId,
                      transferId: value.transferId,
                      method: "WEB_PORTAL"
                    })}
          >
            <Check size={15} /> {loading ? "Confirming..." : "Confirm transfer"}
          </button>
          <button
            type="button"
            className="btn danger"
            disabled={loading || loadingReject}
            onClick={() => handleApproval({
                      rejected: true,
                      requestId: value.requestId,
                      transferId: value.transferId,
                      method: "WEB_PORTAL"
                    })}
          >
            <X size={15} /> {loadingReject ? "Rejecting..." : "Reject transfer"}
          </button>
        </div>
      )}
    </Card>
  );
};