import { useState } from "react";
import {Routes,Route,Navigate} from "react-router-dom"
import LoginPage from "./pages/LoginPage";
import Dashboard from "./pages/Dashboard";
import "./App.css";


function App() {
  return(
    <Routes>
      <Route path="/login" element={<LoginPage/>}/>
      <Route path="/dashboard" element={<Dashboard/>}/>
      <Route path="/" element={<Navigate to="/login"/>}/>
    </Routes>
  )
 
}

export default App;
