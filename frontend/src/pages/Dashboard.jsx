import { FaRegUser } from "react-icons/fa";
import { useState } from "react";

function Dashboard() {
   const token=localStorage.getItem("token");
   const [url,setUrl]=useState("");
   const [result,setResult]=useState(null);
   const [loading,setLoading]=useState(false);

   const handleShorten=async(e)=>{
    e.preventDefault();
    setLoading(true)
    setResult(null)

    try{
        const res=await fetch("http://localhost:8000/encode",{
            method:"POST",
            headers:{
                "Content-Type":"application/json",
                "Authorization":`Bearer ${token}`
            },
            body:JSON.stringify({url})
        })
        const data=await res.json()
        setResult(data)

    }catch{
        setResult({error:"Something went wrong"})
    }finally{
        setLoading(false)
    }
   }
  return (
    <div className="w-screen h-screen bg-black">
      <div className="w-screen h-screen bg-[linear-gradient(to_right,#80808012_2px,transparent_2px),linear-gradient(to_bottom,#80808012_2px,transparent_2px)] bg-size-[48px_48px] flex flex-col">
        {/* Navbar */}
        <div className="w-full flex justify-between items-center px-8 py-4 border-b border-white/10">
          <div className="text-white text-4xl font-bold tracking-wider">
            <span>Secure</span>
            <span className="text-green-400">Link</span>
          </div>
          <div className="rounded-full border-2 border-green-400 p-2">
            <FaRegUser className="text-white hover:scale-105 h-5 w-5 cursor-pointer" />
          </div>
        </div>

        {/* Main content — centered in the remaining space */}
        <div className="flex-1 flex flex-col justify-center items-center">
          {/* link input */}
          <form className="w-[600px] flex items-center gap-3 rounded-full border border-white/40 focus-within:border-green-500/60 pl-5 pr-2 py-2 transition"
          onSubmit={handleShorten}>
            <span className="text-gray-400">🔗</span>
            <input
              type="text"
              placeholder="Enter link to shorten or analyze"
              className="text-white outline-none flex-1 bg-transparent"
            />
            <button type="submit" disabled={loading} className="text-white bg-green-600 rounded-full px-6 py-3 hover:bg-green-500">
              {loading?"Scanning...":"Shorten Now!"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
