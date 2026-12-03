import { Check, X } from "lucide-react";
import { Badge } from "../Components/Badge";
import { Card } from "../Components/Card";
import { PageHeading } from "../Components/PageHeading";
import { Stat } from "../Components/Stat";
import { useNavigate } from "react-router";
import { useSelector } from "react-redux";
import { useEffect, useState } from "react";
import type { IncomingTransferPayload, LandlorAprovalDto, LandOwnerDash } from "../types/parcels.type";
import { commandService } from "../service/commonService";
import { parcelRecords } from "../service/parcels";
import { formatDate } from "../app/utils";
import { IncomingTransferCard } from "../Components/IncomingTransferCard";

export function LandownerPage() {

  const navigate = useNavigate();
  const [decision, setDecision] = useState<
    "approved" | "rejected" | null
  >(null); 
  const [loading, setLoading] = useState<boolean>(false);
  const [request, setRequest] = useState<IncomingTransferPayload[]>([]);
  const [loadingRject, setloadingRject] = useState<boolean>(false);
  const user = useSelector((state: any) => state.auth.user)
  const [details, setDetails] = useState<LandOwnerDash>({
    completedRequest: 0,
    incommingRequest: 0,
    properties: 0,
    propertyList: [],
    request: []
  });

  const handlerFetch = async () => {
    try {
      const res = await commandService.landownerDash();
      setDetails(res.data);
    } catch {
      
    }
  }

    const handlerFetchRequests = async () => {
    try {
      const res = await commandService.landownerRequests();
      setRequest(res.data);
    } catch {
      
    }
  }

  const handleApproval = async (data: LandlorAprovalDto) => {
    try {
      if(data.rejected){
        setloadingRject(true)
      } else{
        setLoading(true)
      }
      await parcelRecords.landownerAprove(data);
      if(data.rejected){
        setDecision("rejected")
      } else{
        setDecision("approved")
      }

    } catch (e) {
      console.log(e);
    } finally{
      if(data.rejected){
        setloadingRject(false)
      } else{
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    handlerFetch();
    handlerFetchRequests();
  }, [])

  return (
    <>
      <PageHeading
        title="Landowner Portal"
        subtitle="Your property. Your identity. Your authority."
      />
      <Card className="profile-card section-gap">
        <div className="profile-avatar">MW</div>
        <div className="profile-copy">
          <b>{user?.name}</b>
          <small>Email: {user?.email} · Verified citizen</small>
        </div>
        <Badge tone="green">Identity verified</Badge>
      </Card>
      <div className="stats-grid">
        <Stat label="My properties" value={details.properties+""} note="Registered parcels" />
        <Stat
          label="Incoming requests"
          value={details.incommingRequest+""}
          note="Requires your action"
          tone="warn"
        />
        <Stat label="Completed transfers" value={details.completedRequest+""} note="This account" />
        <Stat
          label="Account status"
          value="Protected"
          note="Identity verified"
          tone="good"
        />
      </div>
      <Card className="section-gap">
        <h3>My registered properties</h3>
          {
            details.propertyList.map(item => (
              <div className="property-row">
                <div>
                  <b>{item.parcelNumber}</b>
                  <small>{item.county} · {item.size} Ha</small>
                </div>
                <Badge tone="green">Verified</Badge>
                <button className="btn" onClick={() => navigate(`/certificate`,{
                  state: {
                    parcelNumber: item.parcelNumber
                  }
                })}>
                  View title
                </button>
              </div>
            ))
          }
        {/* <div className="property-row">
          <div>
            <b>KJD/LOI/4590</b>
            <small>Loitokitok · Kajiado · 0.080 Ha</small>
          </div>
          <Badge tone="green">Verified</Badge>
          <button className="btn" onClick={() => navigate("parcels")}>
            View record
          </button>
        </div> */}
      </Card>
        {/* {details.request.map((value) => (
          <Card className="section-gap request-card">
            <div className="card-heading">
              <h3>Incoming transfer request</h3>
              <Badge
                tone={
                  decision ? (decision === "approved" ? "green" : "red") : "amber"
                }
              >
                {decision
                  ? decision === "approved"
                    ? "Consent confirmed"
                    : "Rejected"
                  : "Action required"}
              </Badge>
            </div>
            <h2 className="record-title">TR-2026-0841</h2>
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
            {decision ? (
              <div className={`decision-message ${decision}`}>
                {decision === "approved"
                  ? "✓ Consent confirmed in this demo. The request can proceed to document verification."
                  : "✕ Transfer rejected. The workflow is stopped; no title version can be minted."}
              </div>
            ) : (
              <div className="button-row">
                <button
                  className="btn primary"
                  disabled={loading}
                  onClick={() => {
                    
                    handleApproval({
                      rejected: false,
                      requestId: value.requestId,
                      transferId: value.transferId,
                      method: "WEB_PORTAL"
                    })
                    
                  }}
                >
                  <Check size={15} /> {loading ?"Confiming..." : "Confirm transfer"}
                </button>
                <button
                  className="btn danger"
                  disabled={loading}
                  onClick={() => {
                    handleApproval({
                      rejected: true,
                      requestId: value.requestId,
                      transferId: value.transferId,
                      method: "WEB_PORTAL"
                    })
                    
                  }}
                >
                  <X size={15} /> {loadingRject ? "Rejecting..." : "Reject transfer"}
                </button>
              </div>
            )}
          </Card>
        ))} */}

        {request.map((value) => (
          <IncomingTransferCard value={value} />
        ))}
    </>
  );
}
