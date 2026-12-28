import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import RegisterPage from './pages/RegisterPage';
import ManagePage from './pages/ManagePage';
import AdminPage from './pages/AdminPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-[#0f0c0c] text-[#efe9de]">
        <Navbar />
        <div className="flex-1">
          <Routes>
            <Route path="/" element={<RegisterPage />} />
            <Route path="/manage" element={<ManagePage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Routes>
        </div>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
