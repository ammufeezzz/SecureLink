import { FaRegUser } from "react-icons/fa";
import { useState, useEffect } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { API_BASE } from "../api";

function Dashboard() {
  const token = localStorage.getItem("token");
  const [url, setUrl] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState(false);
  const [links, setLinks] = useState([]);
  const [linksError, setLinksError] = useState(null);

  const [view, setView] = useState("shorten");
  const navigate = useNavigate();

  if (!token) return <Navigate to="/login" replace />;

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
        body: JSON.stringify({ url }),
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
    if (view != "analytics") return;
    const fetchLinks = async () => {
      try {
        const res = await fetch(`${API_BASE}/my-links`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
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
  }, [view]);
  return (
    <div className="w-screen h-screen bg-black">
      <div className="w-screen h-screen bg-[linear-gradient(to_right,#80808012_2px,transparent_2px),linear-gradient(to_bottom,#80808012_2px,transparent_2px)] bg-size-[48px_48px] flex flex-col">
        {/* Navbar */}
        <div className="w-full flex justify-between items-center px-8 py-4 border-b border-white/10">
          <div className="text-white text-4xl font-bold tracking-wider">
            <span>Secure</span>
            <span className="text-green-400">Link</span>
          </div>
          <div className="flex text-white justify-between space-x-4 font-semibold ">
            <div className="flex gap-6">
              <button
                onClick={() => setView("shorten")}
                className={`cursor-pointer border border-transparent border-b-4  hover:border-b-green-500 ${view === "shorten" ? "border-b-green-500" : "border-transparent"}`}
              >
                Shorten
              </button>
              <button
                onClick={() => setView("analytics")}
                className={`cursor-pointer border border-transparent border-b-4 hover:border-b-green-500 ${view === "analytics" ? "border-b-green-500" : "border-transparent"}`}
              >
                Analytics
              </button>
            </div>

            <div className="rounded-full border-2 border-green-400 p-2 relative ml-6">
              <FaRegUser
                className="text-white hover:scale-105 h-5 w-5 cursor-pointer"
                onClick={() => setProfile(!profile)}
              />
              {profile && (
                <div className="flex flex-col bg-white/20 text-white rounded-md px-4 py-2 gap-2 absolute top-full right-0 mt-2 z-10 justify-between items-center">
                  <span className="font-medium text-md ">
                    {localStorage.getItem("username").toLocaleUpperCase()}
                  </span>
                  <button
                    className="cursor-pointer text-white bg-green-400 hover:bg-green-500 rounded-lg py-1  px-2"
                    onClick={handleLogout}
                  >
                    LogOut
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Main content — centered in the remaining space */}
        <div className="flex-1 flex flex-col justify-center items-center">
          {/* link input */}
          {view === "shorten" ? (
            <>
              <form
                className="w-[600px] flex items-center gap-3 rounded-full border border-white/40 focus-within:border-green-500/60 pl-5 pr-2 py-2 transition"
                onSubmit={handleShorten}
              >
                <span className="text-gray-400">🔗</span>
                <input
                  type="text"
                  placeholder="Enter link to shorten or analyze"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="text-white outline-none flex-1 bg-transparent"
                />
                <button
                  type="submit"
                  disabled={loading || !url.trim()}
                  className="text-white bg-green-600 rounded-full px-6 py-3 hover:bg-green-500 cursor-pointer"
                >
                  {loading ? "Scanning..." : "Shorten Now!"}
                </button>
              </form>
              {result && (
                <div className="mt-4">
                  {result.error && (
                    <p className="text-red-400">{result.error}</p>
                  )}

                  {result.detail && (
                    <p className="text-red-400">{result.detail}</p>
                  )}

                  {result.safe === true && (
                    <div className="text-white">
                      <div className="flex gap-6 justify-center items-center">
                        <span className="underline">{result.short_url}</span>
                        <button
                          className="rounded-md bg-green-500 hover:bg-green-600 px-2 py-1 cursor-pointer"
                          onClick={() =>
                            navigator.clipboard.writeText(result.short_url)
                          }
                        >
                          Copy Url
                        </button>
                      </div>
                    </div>
                  )}

                  {result.safe == false && (
                    <div className="text-white">
                      <p>{result.message}</p>
                      <ul>
                        {result.reasons.map((r, i) => (
                          <li key={i}>{`-> ${r}`}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="text-white">
              {linksError ? (
                <p className="text-red-400">{linksError}</p>
              ) : links.length === 0 ? (
                <p className="text-gray-400">No links yet.</p>
              ) : (
                <table className="w-full border-collapse text-white">
                  <thead>
                    {" "}
                    <tr>
                      <th className="text-left px-4 py-3 border-b border-white/20 text-gray-400 text-sm uppercase">
                        Original URL
                      </th>
                      <th className="text-left px-4 py-3 border-b border-white/20 text-gray-400 text-sm uppercase">
                        Short URL
                      </th>
                      <th className="text-left px-4 py-3 border-b border-white/20 text-gray-400 text-sm uppercase">
                        Clicks
                      </th>
                      <th className="text-left px-4 py-3 border-b border-white/20 text-gray-400 text-sm uppercase">
                        Last Accessed
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {" "}
                    {links.map((link) => (
                      <tr
                        key={link.code}
                        className="hover:bg-white/5 transition"
                      >
                        <td className="px-4 py-3 border-b border-white/10">
                          {link.url}
                        </td>
                        <td className="px-4 py-3 border-b border-white/10">
                          <a href={link.short_url} target="_blank">
                            {link.short_url}
                          </a>
                        </td>
                        <td className="px-4 py-3 border-b border-white/10">
                          {link.total_clicks}
                        </td>
                        <td className="px-4 py-3 border-b border-white/10">
                          {link.last_accessed
                            ? new Date(link.last_accessed).toLocaleString()
                            : "Never"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
