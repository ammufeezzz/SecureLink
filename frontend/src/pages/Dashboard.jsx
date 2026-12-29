import { useEffect, useRef, useState } from "react";
import { FaRegUser } from "react-icons/fa";
import { Navigate, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { API_BASE } from "../api";

const isLinkExpired = (expiresAt) =>
  expiresAt && new Date(expiresAt).getTime() <= Date.now();

function Dashboard() {
  const token = localStorage.getItem("token");
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("never");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState(false);
  const [links, setLinks] = useState([]);
  const [linksError, setLinksError] = useState(null);
  const [linkActionError, setLinkActionError] = useState(null);
  const [qrLink, setQrLink] = useState(null);
  const [view, setView] = useState("shorten");
  const qrContainerRef = useRef(null);
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    navigate("/login");
  };

  const handleShorten = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setResult(null);

    try {
      const res = await fetch(`${API_BASE}/encode`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          url,
          expires_in_days:
            expiresInDays === "never" ? null : Number(expiresInDays),
          alias: alias.trim() || null,
        }),
      });
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({ error: "Something went wrong" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (view !== "analytics") return;
    const fetchLinks = async () => {
      try {
        const res = await fetch(`${API_BASE}/my-links`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Could not load your links");
        const data = await res.json();
        setLinks(data);
        setLinksError(null);
      } catch {
        setLinksError("Could not load your links");
        setLinks([]);
      }
    };
    fetchLinks();
  }, [view, token]);

  if (!token) return <Navigate to="/login" replace />;

  const handleLinkStatus = async (link) => {
    setLinkActionError(null);
    try {
      const res = await fetch(
        `${API_BASE}/my-links/${encodeURIComponent(link.code)}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ is_active: !link.is_active }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Could not update this link");
      setLinks((current) =>
        current.map((item) =>
          item.code === link.code
            ? { ...item, is_active: data.is_active }
            : item,
        ),
      );
    } catch (error) {
      setLinkActionError(error.message);
    }
  };

  const handleDeleteLink = async (link) => {
    if (!window.confirm(`Delete the short link ${link.short_url}?`)) return;
    setLinkActionError(null);
    try {
      const res = await fetch(
        `${API_BASE}/my-links/${encodeURIComponent(link.code)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Could not delete this link");
      setLinks((current) => current.filter((item) => item.code !== link.code));
      if (qrLink?.code === link.code) setQrLink(null);
    } catch (error) {
      setLinkActionError(error.message);
    }
  };

  const handleDownloadQr = () => {
    const svg = qrContainerRef.current?.querySelector("svg");
    if (!svg || !qrLink) return;
    const source = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = downloadUrl;
    anchor.download = `securelink-${qrLink.code}.svg`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  };

  const handleDownloadCsv = () => {
    const dailyDates = [
      ...new Set(
        links.flatMap((link) => Object.keys(link.daily_clicks || {})),
      ),
    ].sort();
    const rows = [
      [
        "Code",
        "Original URL",
        "Short URL",
        "Status",
        "Total clicks",
        "Last accessed",
        "Expires",
        ...dailyDates.map((date) => `Clicks ${date}`),
      ],
      ...links.map((link) => [
        link.code,
        link.url,
        link.short_url,
        isLinkExpired(link.expires_at)
          ? "Expired"
          : link.is_active === false
            ? "Paused"
            : "Active",
        link.total_clicks ?? 0,
        link.last_accessed
          ? new Date(link.last_accessed).toISOString()
          : "",
        link.expires_at ? new Date(link.expires_at).toISOString() : "",
        ...dailyDates.map(
          (date) => Number(link.daily_clicks?.[date]) || 0,
        ),
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`)
          .join(","),
      )
      .join("\r\n");
    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8",
    });
    const downloadUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = downloadUrl;
    anchor.download = `securelink-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  };

  const today = new Date();
  const weeklyClicks = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setUTCDate(today.getUTCDate() - (6 - index));
    const key = day.toISOString().slice(0, 10);
    const clicks = links.reduce(
      (total, link) => total + (Number(link.daily_clicks?.[key]) || 0),
      0,
    );
    return {
      key,
      clicks,
      label: day.toLocaleDateString(undefined, {
        weekday: "short",
        timeZone: "UTC",
      }),
    };
  });
  const maxDailyClicks = Math.max(1, ...weeklyClicks.map((day) => day.clicks));
  const totalClicks = links.reduce(
    (total, link) => total + (Number(link.total_clicks) || 0),
    0,
  );
  const activeLinks = links.filter(
    (link) => link.is_active !== false && !isLinkExpired(link.expires_at),
  ).length;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="min-h-screen bg-[linear-gradient(to_right,#80808012_2px,transparent_2px),linear-gradient(to_bottom,#80808012_2px,transparent_2px)] bg-size-[48px_48px] flex flex-col">
        <header className="w-full flex justify-between items-center px-4 sm:px-8 py-4 border-b border-white/10">
          <div className="text-3xl sm:text-4xl font-bold tracking-wider">
            <span>Secure</span>
            <span className="text-green-400">Link</span>
          </div>
          <div className="flex items-center gap-4 sm:gap-6 font-semibold">
            <button
              onClick={() => setView("shorten")}
              className={`cursor-pointer border-b-4 py-2 ${view === "shorten" ? "border-green-500" : "border-transparent hover:border-green-500"}`}
            >
              Shorten
            </button>
            <button
              onClick={() => setView("analytics")}
              className={`cursor-pointer border-b-4 py-2 ${view === "analytics" ? "border-green-500" : "border-transparent hover:border-green-500"}`}
            >
              Analytics
            </button>
            <div className="rounded-full border-2 border-green-400 p-2 relative">
              <FaRegUser
                aria-label="Profile"
                className="text-white hover:scale-105 h-5 w-5 cursor-pointer"
                onClick={() => setProfile(!profile)}
              />
              {profile && (
                <div className="flex flex-col bg-[#222] text-white rounded-md px-4 py-2 gap-2 absolute top-full right-0 mt-2 z-10 items-center">
                  <span className="font-medium text-md">
                    {(localStorage.getItem("username") || "").toUpperCase()}
                  </span>
                  <button
                    className="cursor-pointer bg-green-500 hover:bg-green-600 rounded-lg py-1 px-2"
                    onClick={handleLogout}
                  >
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-12">
          {view === "shorten" ? (
            <section className="min-h-[60vh] flex flex-col justify-center items-center">
              <form
                className="w-full max-w-2xl flex flex-col gap-3 rounded-2xl border border-white/40 focus-within:border-green-500/60 p-3 transition"
                onSubmit={handleShorten}
              >
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline text-gray-400">🔗</span>
                  <input
                    type="text"
                    placeholder="Enter link to shorten or analyze"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="text-white outline-none flex-1 bg-transparent px-2 py-2"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    aria-label="Custom short link alias"
                    placeholder="Custom alias (optional)"
                    value={alias}
                    onChange={(event) => setAlias(event.target.value)}
                    minLength={3}
                    maxLength={30}
                    pattern="[A-Za-z0-9]+(-[A-Za-z0-9]+)*"
                    title="Use 3-30 letters or numbers separated by single hyphens."
                    className="min-w-0 flex-1 rounded-full bg-black text-white border border-white/20 px-4 py-3"
                  />
                  <select
                    aria-label="Link expiration"
                    value={expiresInDays}
                    onChange={(event) => setExpiresInDays(event.target.value)}
                    className="rounded-full bg-black text-white border border-white/20 px-4 py-3"
                  >
                    <option value="never">Never expires</option>
                    <option value="1">Expires in 1 day</option>
                    <option value="7">Expires in 7 days</option>
                    <option value="30">Expires in 30 days</option>
                  </select>
                  <button
                    type="submit"
                    disabled={loading || !url.trim()}
                    className="text-white bg-green-600 rounded-full px-6 py-3 hover:bg-green-500 disabled:opacity-50 cursor-pointer"
                  >
                    {loading ? "Scanning..." : "Shorten now"}
                  </button>
                </div>
              </form>
              {result && (
                <div className="mt-4 max-w-2xl text-center">
                  {(result.error || result.detail) && (
                    <p className="text-red-400">
                      {result.error || result.detail}
                    </p>
                  )}
                  {result.safe === true && (
                    <div>
                      <div className="flex flex-wrap gap-4 justify-center items-center">
                        <a className="underline break-all" href={result.short_url}>
                          {result.short_url}
                        </a>
                        <button
                          className="rounded-md bg-green-500 hover:bg-green-600 px-3 py-2 cursor-pointer"
                          onClick={() =>
                            navigator.clipboard.writeText(result.short_url)
                          }
                        >
                          Copy URL
                        </button>
                      </div>
                      <p className="text-sm text-gray-400 mt-2">
                        {result.expires_at
                          ? `Expires ${new Date(result.expires_at).toLocaleString()}`
                          : "Never expires"}
                      </p>
                    </div>
                  )}
                  {result.safe === false && (
                    <div>
                      <p>{result.message}</p>
                      <ul className="mt-2 text-left">
                        {result.reasons.map((reason) => (
                          <li key={reason}>→ {reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>
          ) : (
            <section>
              <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                <h1 className="text-3xl font-semibold">Link analytics</h1>
                <button
                  type="button"
                  disabled={links.length === 0 || Boolean(linksError)}
                  onClick={handleDownloadCsv}
                  className="rounded-lg bg-green-600 px-4 py-2 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Export CSV
                </button>
              </div>
              {linksError ? (
                <p className="text-red-400">{linksError}</p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    {[
                      ["Total clicks", totalClicks],
                      ["Your links", links.length],
                      ["Active links", activeLinks],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-xl border border-white/10 bg-white/5 p-5"
                      >
                        <p className="text-gray-400">{label}</p>
                        <p className="text-3xl font-semibold mt-1">{value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-white/10 bg-white/5 p-5 mb-8">
                    <h2 className="text-lg font-semibold mb-5">
                      Clicks over the last 7 days
                    </h2>
                    <div
                      className="h-52 flex items-end justify-around gap-2 sm:gap-5"
                      aria-label="Daily clicks for the last seven days"
                    >
                      {weeklyClicks.map((day) => (
                        <div
                          key={day.key}
                          className="h-full flex-1 flex flex-col justify-end items-center gap-2"
                        >
                          <span className="text-xs text-gray-400">
                            {day.clicks}
                          </span>
                          <div className="w-full max-w-16 h-36 flex items-end">
                            <div
                              className="w-full rounded-t-md bg-green-500 transition-all"
                              style={{
                                height: `${Math.max(4, (day.clicks / maxDailyClicks) * 100)}%`,
                              }}
                              title={`${day.clicks} clicks`}
                            />
                          </div>
                          <span className="text-xs text-gray-400">
                            {day.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {linkActionError && (
                    <p className="text-red-400 mb-4">{linkActionError}</p>
                  )}
                  {links.length === 0 ? (
                    <p className="text-gray-400">No links yet.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-white/10">
                      <table className="w-full border-collapse text-white min-w-[760px]">
                        <thead>
                          <tr>
                            {[
                              "Original URL",
                              "Short URL",
                              "Status",
                              "Clicks",
                              "Expires",
                              "Last accessed",
                              "Actions",
                            ].map((heading) => (
                              <th
                                key={heading}
                                className="text-left px-4 py-3 border-b border-white/20 text-gray-400 text-xs uppercase"
                              >
                                {heading}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {links.map((link) => (
                            <tr
                              key={link.code}
                              className="hover:bg-white/5 transition"
                            >
                              <td className="px-4 py-3 border-b border-white/10 max-w-64 truncate">
                                {link.url}
                              </td>
                              <td className="px-4 py-3 border-b border-white/10">
                                <a
                                  href={link.short_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-green-300 hover:underline"
                                >
                                  {link.short_url}
                                </a>
                              </td>
                              <td className="px-4 py-3 border-b border-white/10">
                                <span
                                  className={
                                    link.is_active === false ||
                                    isLinkExpired(link.expires_at)
                                      ? "text-yellow-300"
                                      : "text-green-300"
                                  }
                                >
                                  {isLinkExpired(link.expires_at)
                                    ? "Expired"
                                    : link.is_active === false
                                      ? "Paused"
                                      : "Active"}
                                </span>
                              </td>
                              <td className="px-4 py-3 border-b border-white/10">
                                {link.total_clicks}
                              </td>
                              <td className="px-4 py-3 border-b border-white/10">
                                {link.expires_at
                                  ? new Date(link.expires_at).toLocaleString()
                                  : "Never"}
                              </td>
                              <td className="px-4 py-3 border-b border-white/10">
                                {link.last_accessed
                                  ? new Date(
                                      link.last_accessed,
                                    ).toLocaleString()
                                  : "Never"}
                              </td>
                              <td className="px-4 py-3 border-b border-white/10">
                                <div className="flex gap-2">
                                  <button
                                    className="rounded bg-white/10 px-2 py-1 hover:bg-white/20"
                                    onClick={() => setQrLink(link)}
                                  >
                                    QR
                                  </button>
                                  <button
                                    className="rounded bg-white/10 px-2 py-1 hover:bg-white/20"
                                    onClick={() => handleLinkStatus(link)}
                                  >
                                    {link.is_active === false
                                      ? "Resume"
                                      : "Pause"}
                                  </button>
                                  <button
                                    className="rounded bg-red-500/20 text-red-300 px-2 py-1 hover:bg-red-500/40"
                                    onClick={() => handleDeleteLink(link)}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </section>
          )}
        </main>
      </div>

      {qrLink && (
        <div
          className="fixed inset-0 z-20 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setQrLink(null)}
        >
          <div
            className="rounded-2xl bg-white text-black p-6 w-full max-w-sm text-center"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="text-xl font-semibold mb-4">QR code</h2>
            <div ref={qrContainerRef} className="flex justify-center mb-4">
              <QRCodeSVG value={qrLink.short_url} size={220} level="M" />
            </div>
            <p className="text-sm break-all mb-4">{qrLink.short_url}</p>
            <div className="flex justify-center gap-3">
              <button
                className="rounded-lg bg-green-600 text-white px-4 py-2 hover:bg-green-500"
                onClick={handleDownloadQr}
              >
                Download SVG
              </button>
              <button
                className="rounded-lg bg-gray-200 px-4 py-2 hover:bg-gray-300"
                onClick={() => setQrLink(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
