// src/routes/authRoutes.tsx
import { Route, Navigate } from "react-router-dom";
import AuthLayout from "../views/layout/AuthLayout";
import AdminLogin from "../views/Auth/Login";
import ForgotPassword from "../views/Auth/ForgotPassword";
import ForgotPasswordEmailSent from "../views/Auth/ForgotPasswordEmailSent";
import ResetPassword from "../views/Auth/ResetPassword";
import PublicRoute from "../views/PublicRoute";
import XogosSso from "../views/Auth/XogosSso";

const AuthRoutes = () => {
  return (
    <Route element={<AuthLayout />}>
      <Route path="/" element={<Navigate to="login" replace />} />
      {/* Unknown addresses: to sign-in, which sends a signed-in admin on to the dashboard (it used to be a blank page) */}
      <Route path="*" element={<Navigate to="/login" replace />} />
      {/* Admins arriving from a Xogos sign-in (one-time code in the URL fragment) */}
      <Route path="sso" element={<XogosSso />} />

      <Route element={<PublicRoute />}>
        <Route path="login" element={<AdminLogin />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route
          path="forgot-password-email-sent"
          element={<ForgotPasswordEmailSent />}
        />
        <Route path="reset-password/:token" element={<ResetPassword />} />
      </Route>
      
    </Route>
  );
};

export default AuthRoutes;
