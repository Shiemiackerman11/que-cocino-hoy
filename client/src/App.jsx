/**
 * @fileoverview Componente principal de enrutamiento y estructura de la aplicación frontend (React Router).
 * Define las rutas públicas, de usuario y el panel de administración protegido.
 */

import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';

import Inicio from './pages/Inicio';
import Categoria from './pages/Categoria';
import DetalleReceta from './pages/DetalleReceta';
import PerfilUsuario from './pages/PerfilUsuario';
import NoEncontrada from './pages/NoEncontrada';
import RevisarCorreo from './pages/RevisarCorreo';
import Login from './components/Login';
import Register from './components/Register';

// Admin
import AdminLogin from './pages/AdminLogin';
import AdminLayout from './components/AdminLayout';
import AdminDashboard from './pages/AdminDashboard';
import AdminAprobaciones from './pages/AdminAprobaciones';
import AdminGuard from './components/AdminGuard';

import './styles/global.css';

/**
 * Componente auxiliar que desplaza la ventana al inicio de la página al cambiar de ruta.
 * @returns {null} No renderiza elementos visuales.
 */
function ScrollArriba() {
    const { pathname } = useLocation();
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);
    return null;
}

/**
 * Componente raíz de la aplicación que configura el enrutador y las vistas.
 * @returns {JSX.Element} Estructura de navegación de la aplicación.
 */
export default function App() {
    return (
        <BrowserRouter>
            <ScrollArriba />
            <Routes>
                {/* Rutas Públicas y de Usuario */}
                <Route path="/" element={<Inicio />} />
                <Route path="/categoria/:id" element={<Categoria />} />
                <Route path="/receta/:id" element={<DetalleReceta />} />
                <Route path="/login" element={<Login />} />
                <Route path="/registro" element={<Register />} />
                <Route path="/perfil" element={<PerfilUsuario />} />
                <Route path="/revisar-correo" element={<RevisarCorreo />} />
                <Route path="/verificar-correo" element={<RevisarCorreo />} />

                {/* Rutas de Administrador */}
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin" element={
                    <AdminGuard>
                        <AdminLayout />
                    </AdminGuard>
                }>
                    {/* El index renderiza el Dashboard */}
                    <Route index element={<AdminDashboard />} />
                    <Route path="aprobaciones" element={<AdminAprobaciones />} />
                    {/* Aquí puedes añadir más rutas internas del admin */}
                </Route>

                <Route path="*" element={<NoEncontrada />} />
            </Routes>
        </BrowserRouter>
    );
}