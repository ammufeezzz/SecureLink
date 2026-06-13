import { useState } from "react";
import reactLogo from "./assets/react.svg";
import viteLogo from "./assets/vite.svg";
import heroImg from "./assets/hero.png";
import "./App.css";

function App() {
  const [count, setCount] = useState(0);

  return (
    <>
      <div className="w-screen h-screen bg-black">
        <div
          className="w-screen h-screen bg-[linear-gradient(to_right,#80808012_2px,transparent_2px),linear-gradient(to_bottom,#80808012_2px,transparent_2px)] flex inset-0 justify-center items-center bg-size-[48px_48px] "
          style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}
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
                Create Account
              </h2>

              <p className="mb-6 text-gray-400">
                Secure your links with AI-powered protection.
              </p>

              <form className="flex flex-col gap-4">
                <input
                  type="text"
                  placeholder="Username"
                  className="rounded-lg border border-gray-700 bg-black px-4 py-3 text-white outline-none transition focus:border-green-500"
                />

                <input
                  type="email"
                  placeholder="Email"
                  className="rounded-lg border border-gray-700 bg-black px-4 py-3 text-white outline-none transition focus:border-green-500"
                />

                <input
                  type="password"
                  placeholder="Password"
                  className="rounded-lg border border-gray-700 bg-black px-4 py-3 text-white outline-none transition focus:border-green-500"
                />

                <button
                  type="submit"
                  className="mt-2 rounded-lg bg-green-600 py-3 font-semibold text-white transition hover:bg-green-500"
                >
                  Sign Up
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-gray-400">
                Already have an account?{" "}
                <span className="cursor-pointer text-green-500 hover:text-green-400">
                  Login
                </span>
              </p>
            </div>

            {/* register/login card*/}
          </div>
        </div>
      </div>
    </>
  );
}

export default App;
