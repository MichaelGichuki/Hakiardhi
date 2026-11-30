import { useEffect, useState } from "react";
import { FileSearch, FileSpreadsheet, Printer, Search } from "lucide-react";
import { parcelRecords } from "../service/parcels";
import type {
  LandSearchReportResponse,
  TransferReportResponse,
} from "../types/parcels.type";

type ReportTab = "search-report" | "transfer-report";

export interface LandReportsPageProps {
  apiBaseUrl?: string;
  initialParcelNumber?: string;
  initialTransferReference?: string;
}

function formatConsentStatus(status: boolean | null): {
  label: string;
  tone: "green" | "red" | "amber";
} {
  if (status === true) return { label: "Approved", tone: "green" };
  if (status === false) return { label: "Rejected", tone: "red" };
  return { label: "Pending", tone: "amber" };
}

export function LandReportsPage({
  apiBaseUrl = "",
  initialParcelNumber = "KJD/LOI/4581",
  initialTransferReference = "",
}: LandReportsPageProps) {
  const [tab, setTab] = useState<ReportTab>("search-report");
  const [parcelInput, setParcelInput] = useState(initialParcelNumber);
  const [transferRefInput, setTransferRefInput] = useState(
    initialTransferReference,
  );

  const [searchReport, setSearchReport] =
    useState<LandSearchReportResponse | null>(null);
  const [transferReport, setTransferReport] =
    useState<TransferReportResponse | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const base = apiBaseUrl.replace(/\/$/, "");

  const fetchLandSearchReport = async (parcelNumber: string) => {
    const cleanParcel = parcelNumber.trim().toUpperCase();
    if (!cleanParcel) {
      setSearchReport(null);
      setError("Enter a parcel number to fetch the Land Search Report.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      //   const res = await fetch(`${base}/api/reports/land-search?parcelNumber=${encodeURIComponent(cleanParcel)}`)
      const res = await parcelRecords.getSeatch(cleanParcel);
      //   const data = await res.json()
      //   if (!res.ok) {
      //     setSearchReport(null)
      //     return
      //   }
      setSearchReport(res.data);
    } catch {
      setError("Failed to load Land Search Report.");
      setSearchReport(null);
      //   setError('Network error while fetching Land Search Report.')
    } finally {
      setLoading(false);
    }
  };

  const fetchTransferReport = async (
    reference: string,
    parcelNumber: string,
  ) => {
    const cleanRef = reference.trim();
    const cleanParcel = parcelNumber.trim().toUpperCase();

    if (!cleanRef && !cleanParcel) {
      setTransferReport(null);
      setError(
        "Enter a transfer reference (e.g. TR-2026-0841) or a parcel number.",
      );
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      //   if (cleanRef) params.set('reference', cleanRef)
      //   else if (cleanParcel) params.set('parcelNumber', cleanParcel)

      const res = await parcelRecords.getTransferReport(parcelNumber);
      setTransferReport(res.data as TransferReportResponse);
    } catch {
      setError("Failed to load Transfer Report.");
      setTransferReport(null);
      //   setError('Network error while fetching Transfer Report.')
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === "search-report") {
      void fetchLandSearchReport(parcelInput);
    } else {
      void fetchTransferReport(transferRefInput, parcelInput);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "search-report") {
      void fetchLandSearchReport(parcelInput);
    } else {
      void fetchTransferReport(transferRefInput, parcelInput);
    }
  };

  const activeReportLoaded =
    tab === "search-report" ? Boolean(searchReport) : Boolean(transferReport);

  return (
    <div>
      <div className="page-heading">
        <div>
          <h1>Land Search &amp; Transfer Reports</h1>
          <p>
            Live registry and ledger reports for parcel ownership, integrity
            verdicts, and transfer progress.
          </p>
        </div>
        <button
          type="button"
          className="btn primary"
          onClick={() => window.print()}
          disabled={!activeReportLoaded || loading}
        >
          <Printer size={14} /> Print report
        </button>
      </div>

      <section className="card section-gap">
        <div className="report-tabs">
          <button
            type="button"
            className={`btn ${tab === "search-report" ? "primary" : ""}`}
            onClick={() => setTab("search-report")}
          >
            <FileSearch size={14} /> Land Search Report
          </button>
          <button
            type="button"
            className={`btn ${tab === "transfer-report" ? "primary" : ""}`}
            onClick={() => setTab("transfer-report")}
          >
            <FileSpreadsheet size={14} /> Transfer Report
          </button>
        </div>

        <form onSubmit={handleSubmit} className="section-gap">
          <div className="two-col">
            <div>
              <label className="field-label" htmlFor="report-parcel-input">
                Parcel Number
              </label>
              <input
                id="report-parcel-input"
                className="text-input"
                value={parcelInput}
                onChange={(e) => setParcelInput(e.target.value)}
                placeholder="e.g. KJD/LOI/4581"
              />
            </div>

            {tab === "transfer-report" && (
              <div>
                <label
                  className="field-label"
                  htmlFor="report-transfer-ref-input"
                >
                  Transfer Reference (Optional if Parcel Number provided)
                </label>
                <input
                  id="report-transfer-ref-input"
                  className="text-input"
                  value={transferRefInput}
                  onChange={(e) => setTransferRefInput(e.target.value)}
                  placeholder="e.g. TR-2026-0841"
                />
              </div>
            )}
          </div>

          <div className="button-row">
            <button type="submit" className="btn primary" disabled={loading}>
              <Search size={14} />{" "}
              {loading ? "Loading report..." : "Fetch report"}
            </button>
          </div>
        </form>
      </section>

      {error && (
        <section className="card section-gap">
          <b>Report Lookup Notice</b>
          <p className="muted">{error}</p>
        </section>
      )}

      {!loading && !error && searchReport && tab === "search-report" && (
        <section className="card section-gap">
          <div className="card-heading">
            <div>
              <div className="eyebrow">
                {searchReport.reportType} · GENERATED{" "}
                {new Date(searchReport.generatedAt).toLocaleString()}
              </div>
              <h2 className="record-title">
                {searchReport.parcel?.parcelNumber}
              </h2>
            </div>
            <span
              className={`badge ${searchReport.parcel?.isActive ? "green" : "amber"}`}
            >
              {searchReport.parcel.isActive ? "Active Parcel" : "Inactive"}
            </span>
          </div>

          <div className="record-grid">
            <div>
              <span>Registered Proprietor</span>
              <b>{searchReport.ownership?.owner.name ?? "Unassigned"}</b>
            </div>
            <div>
              <span>Owner Registration / ID</span>
              <b>{searchReport.ownership?.owner.registration ?? "—"}</b>
            </div>
            <div>
              <span>Owner Phone</span>
              <b>{searchReport.ownership?.owner.phoneNumber ?? "—"}</b>
            </div>
            <div>
              <span>County &amp; Tenure</span>
              <b>
                {searchReport.parcel.county} · {searchReport.parcel.tenure}
              </b>
            </div>
            <div>
              <span>Parcel Size</span>
              <b>{searchReport.parcel.size} Ha</b>
            </div>
            <div>
              <span>Title Number &amp; Version</span>
              <b>
                {searchReport.ownership
                  ? `${searchReport.ownership.titleNumber} (v${searchReport.ownership.titleVersionNumber})`
                  : "—"}
              </b>
            </div>
            <div>
              <span>Ledger Reference</span>
              <b>{searchReport.ownership?.ledgerReference ?? "—"}</b>
            </div>
            <div>
              <span>Coordinates (Lat, Lng)</span>
              <b>
                {searchReport.parcel.coordinates.lat},{" "}
                {searchReport.parcel.coordinates.lng}
              </b>
            </div>
          </div>

          {searchReport.parcel.originParcel && (
            <div className="detail-pair section-gap">
              <span>Origin Parcel Lineage</span>
              <b>
                {searchReport.parcel.originParcel.parcelNumber} (
                {searchReport.parcel.originParcel.size} Ha ·{" "}
                {searchReport.parcel.originParcel.county})
              </b>
            </div>
          )}

          {searchReport.integrity && (
            <div className="detail-pair">
              <span>
                Latest Integrity Verdict (
                {new Date(
                  searchReport.integrity.checkedAt,
                ).toLocaleDateString()}
                )
              </span>
              <b>
                {searchReport.integrity.verdict}
                {searchReport.integrity.changedFields
                  ? ` · Changed: ${searchReport.integrity.changedFields}`
                  : ""}
              </b>
            </div>
          )}

          {searchReport.ownership?.sha256 && (
            <div className="section-gap">
              <span className="field-label">Anchored SHA-256 Digest</span>
              <div className="hash">{searchReport.ownership.sha256}</div>
            </div>
          )}

          <div className="section-gap">
            <h3>
              Recent Parcel Transactions (
              {searchReport.recentTransactions.length})
            </h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Type</th>
                    <th>Stage</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Cost (KES)</th>
                  </tr>
                </thead>
                <tbody>
                  {searchReport.recentTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        No transactions recorded for this parcel.
                      </td>
                    </tr>
                  ) : (
                    searchReport.recentTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td>{tx.reference}</td>
                        <td>{tx.transactionType}</td>
                        <td>{tx.stage}</td>
                        <td>{tx.fromOwner}</td>
                        <td>{tx.toBuyer}</td>
                        <td>{tx.cost.toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {!loading && !error && transferReport && tab === "transfer-report" && (
        <section className="card section-gap">
          <div className="card-heading">
            <div>
              <div className="eyebrow">
                {transferReport.reportType} ·{" "}
                {transferReport.transfer.reference}
              </div>
              <h2 className="record-title">
                {transferReport.parcel.parcelNumber}
              </h2>
            </div>
            <span className="badge amber">{transferReport.transfer.stage}</span>
          </div>

          <div className="record-grid">
            <div>
              <span>Transferor (Current Owner)</span>
              <b>
                {transferReport.parties.transferor.name} (
                {transferReport.parties.transferor.registration})
              </b>
            </div>
            <div>
              <span>Transferee (Proposed Buyer)</span>
              <b>
                {transferReport.parties.transferee.name} (
                {transferReport.parties.transferee.registration})
              </b>
            </div>
            <div>
              <span>Transaction Type &amp; Action</span>
              <b>
                {transferReport.transfer.transactionType} ·{" "}
                {transferReport.transfer.action}
              </b>
            </div>
            <div>
              <span>Declared Cost</span>
              <b>KES {transferReport.transfer.cost.toLocaleString()}</b>
            </div>
            <div>
              <span>Parcel Details</span>
              <b>
                {transferReport.parcel.size} Ha · {transferReport.parcel.county}{" "}
                · {transferReport.parcel.tenure}
              </b>
            </div>
            <div>
              <span>Initiated By</span>
              <b>
                {transferReport.parties.initiatedBy.name ??
                  transferReport.parties.initiatedBy.email}{" "}
                ({transferReport.parties.initiatedBy.role})
              </b>
            </div>
          </div>

          {transferReport.parcel.title?.sha256 && (
            <div className="section-gap">
              <span className="field-label">
                Title SHA-256 Digest ({transferReport.parcel.title.titleNumber})
              </span>
              <div className="hash">{transferReport.parcel.title.sha256}</div>
            </div>
          )}

          <div className="section-gap">
            <h3>Supporting Documents ({transferReport.documents.length})</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Document Type</th>
                    <th>File Name</th>
                    <th>Document Hash</th>
                  </tr>
                </thead>
                <tbody>
                  {transferReport.documents.length === 0 ? (
                    <tr>
                      <td colSpan={3}>
                        No active supporting documents attached.
                      </td>
                    </tr>
                  ) : (
                    transferReport.documents.map((doc) => (
                      <tr key={doc.id}>
                        <td>{doc.documentType}</td>
                        <td>{doc.fileName}</td>
                        <td>
                          <code>{doc.documentHash}</code>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="section-gap">
            <h3>
              Consent &amp; Request Logs (
              {transferReport.consentAndRequests.length})
            </h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Request ID</th>
                    <th>Requested By</th>
                    <th>Status</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {transferReport.consentAndRequests.length === 0 ? (
                    <tr>
                      <td colSpan={4}>
                        No consent or request logs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    transferReport.consentAndRequests.map((log) => {
                      const badge = formatConsentStatus(log.status);
                      return (
                        <tr key={log.id}>
                          <td>{log.requestId}</td>
                          <td>
                            {log.requestedBy.name ?? "User"} (
                            {log.requestedBy.role})
                          </td>
                          <td>
                            <span className={`badge ${badge.tone}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td>{new Date(log.updatedAt).toLocaleString()}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default LandReportsPage;
