import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE } from "../api";


function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState("login");
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem("token"));
  const navigate=useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok) {
        setMode("login")
        setMessage("Registered! You can log in now.");
        setIsError(false);
      } else {
        setMessage(data.detail);
        setIsError(true);
      }
    } catch (err) {
      setMessage("Something went wrong");
      setIsError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ username, password }),
      });

      const data = await res.json();

      if (res.ok) {
        localStorage.setItem("token", data.access_token);
        localStorage.setItem("username",data.user_name);
        navigate("/dashboard")
        setMessage("Logged in!");
        setIsLoggedIn(true);
        setIsError(false);
      } else {
        setMessage(data.detail);
        setIsError(true);
      }
    } catch (err) {
      setMessage("Something went wrong");
      setIsError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="w-screen h-screen bg-black">
        <div
          className="w-screen h-screen bg-[linear-gradient(to_right,#80808012_2px,transparent_2px),linear-gradient(to_bottom,#80808012_2px,transparent_2px)] flex inset-0 justify-center items-center bg-size-[48px_48px] "
        >
          <div className=" h-full w-1/2 flex justify-center items-center relative flex-col">
            <div
              className="text-white flex flex-col font-bold space-y-4
"
            >
              <div className="flex flex-col">
                <span className="relative z-10 text-9xl  tracking-wider ">
                  Secure
                </span>

                <span className="relative z-10   tracking-wider  text-9xl text-green-500 ">
                  Link
                </span>
              </div>

              <div className="flex flex-col text-gray-400 text-2xl font-medium">
                <span>Detect phishing links before they spread.</span>
                <span>Shorten, secure and monitor every URL.</span>
              </div>
            </div>

            {/* product name div  */}
          </div>

          <div className="h-full w-1/2 flex justify-center items-center  ">
            <div className="w-[420px] rounded-2xl border border-green-500/20 bg-[#111111] p-8 shadow-lg">
              <h2 className="mb-2 text-3xl font-bold text-white">
                {mode === "login" ? "Welcome Back" : "Create Account"}
              </h2>

              <p className="mb-6 text-gray-400">
                Secure your links with AI-powered protection.
              </p>

              <form
                className="flex flex-col gap-4"
                onSubmit={mode === "login" ? handleLogin : handleRegister}
              >
                <input
                  type="text"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="rounded-lg border border-gray-700 bg-black px-4 py-3 text-white outline-none transition focus:border-green-500"
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded-lg border border-gray-700 bg-black px-4 py-3 text-white outline-none transition focus:border-green-500"
                />

                <button
                  type="submit"
                  className="mt-2 rounded-lg bg-green-600 py-3 font-semibold text-white transition hover:bg-green-500"
                  disabled={loading}
                >
                  {mode === "login"
                    ? loading
                      ? "Signing In..."
                      : "Sign In"
                    : loading
                      ? "Signing Up..."
                      : "Sign Up"}
                </button>
              </form>

              {message ? (
                <p
                  className={`text-sm ${isError ? "text-red-400" : "text-green-400"} text-center mt-4`}
                >
                  {message}
                </p>
              ) : (
                <p className="mt-6 text-center text-sm text-gray-400">
                  {mode === "login"
                    ? "Need an Account? "
                    : "Already have an account? "}
                  <span
                    className="cursor-pointer text-green-500 hover:text-green-400"
                    onClick={() => {
                      setMode(mode === "login" ? "register" : "login");
                      setMessage("");
                    }}
                  >
                    {mode === "login" ? "Sign up" : "Sign in "}
                  </span>
                </p>
              )}
            </div>

            {/* register/login card*/}
          </div>
        </div>
      </div>
    </>
  );
}

export default LoginPage;
