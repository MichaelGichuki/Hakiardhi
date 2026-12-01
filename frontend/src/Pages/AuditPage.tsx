import { Check, Search, X } from "lucide-react";
import { Card } from "../Components/Card";
import { PageHeading } from "../Components/PageHeading";
import { Stat } from "../Components/Stat";
import { Badge } from "../Components/Badge";
import { useEffect, useState } from "react";
import type { AuditDash, LandlorAprovalDto, TransactionHistory } from "../types/parcels.type";
import { commandService } from "../service/commonService";
import { useDebounce } from "../app/hooks";
import { formatDate } from "../app/utils";
import { parcelRecords } from "../service/parcels";
import { useSelector } from "react-redux";
import type { Role } from "../types/auth.types";

export function AuditPage() {

  const [auditQuery, setAuditQuery] = useState("");
  const debouncedSearch = useDebounce(auditQuery, 100);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingRject, setloadingRject] = useState<boolean>(false);
  const user = useSelector((state: any) => state.auth.user)
  const [transactions, setTransactions] =  useState<TransactionHistory[]>([])
  const [decision, setDecision] = useState<
    "approved" | "rejected" | null
  >(null); 


  const [details, setDetails] = useState<AuditDash>({
    currentBlock: 0,
    integrityIssues: 0,
    networkPeers: 0,
    ledgerTransactions: 0,
    request: []
  })

    const handleApproval = async (data: LandlorAprovalDto) => {
      try {
        if(data.rejected){
          setloadingRject(true)
        } else{
          setLoading(true)
        }
        switch (user.role as Role){
          case "Admin":
          case "LandOwner":
            await parcelRecords.landownerAprove(data);
          break;
          case "Registar":
            await parcelRecords.registrarAproval(data);
            break;
          case "VerificationOfficer":    
              await parcelRecords.verificationOfficerAproval(data);
          break;
          case "LandOfficer":
        }


        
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

  async function handleinfo(){
    const res = await commandService.auditTrailDash();
    setDetails(res.data)
  }

  async function handlerSearch(query: string){
    const res = await commandService.transactionHistory(query);
      setTransactions(res.data)
  }

  useEffect(() => {
    handleinfo();
  }, [])

    useEffect(() => {
    handlerSearch(debouncedSearch);
  }, [debouncedSearch]);


  return (
    <>
      <PageHeading
        title="Immutable Audit Trail"
        subtitle="Chronological record of ledger-anchored land registry events."
      />
      <div className="stats-grid">
        <Stat
          label="Ledger transactions"
          value={`${details.ledgerTransactions}`}
          note="Committed records"
        />
        <Stat label="Current block" value={`${details.currentBlock}`} note="Fabric ledger" />
        <Stat
          label="Network peers"
          value={`${details.networkPeers}`}
          note="Synchronized"
          tone="good"
        />
        <Stat
          label="Integrity incidents"
          value={`${details.integrityIssues}`}
          note="No incidents"
          tone="good"
        />
      </div>

      {details.request.map((value) => (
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
        ))}

      <Card className="section-gap">
        <div className="card-heading">
          <h3>Transaction history</h3>
          <div className="search-mini">
            <Search size={14} />
            <input
              placeholder="Search reference / actor..."
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Reference</th>
                <th>Transaction ID</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((row, indx) => (
                <tr key={indx}>
                  <td>{row.timestamp.toString()}</td>
                  <td>{row.actor}</td>
                  <td>{row.action}</td>
                  <td>{row.reference}</td>
                  <td>{row.transactionsId}</td>
                  <td>
                    <Badge tone="green">Committed</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {transactions.length === 0 && (
            <div className="empty-state">No matching transactions found.</div>
          )}
        </div>
        <small className="muted">
          Transaction IDs are shortened display values for this mockup. Full
          cryptographic identifiers are stored in the ledger.
        </small>
      </Card>
    </>
  );
}
