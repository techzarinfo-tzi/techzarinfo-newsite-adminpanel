import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { getToken } from "./api.js";
import Layout from "./components/Layout.jsx";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Conversations from "./pages/Conversations.jsx";
import ConversationDetail from "./pages/ConversationDetail.jsx";
import Enquiries from "./pages/Enquiries.jsx";
import Posts from "./pages/Posts.jsx";
import PostForm from "./pages/PostForm.jsx";
import Careers from "./pages/Careers.jsx";
import Culture from "./pages/Culture.jsx";
import Notifications from "./pages/Notifications.jsx";
import ErpEstimates from "./pages/ErpEstimates.jsx";
import JobApplications from "./pages/JobApplications.jsx";
import Users from "./pages/Users.jsx";
import { ForgotPassword, ResetPassword } from "./pages/PasswordReset.jsx";

function RequireAuth({ children }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        {/* The path the backend's reset emails link to */}
        <Route path="/admin/reset-password/:token" element={<ResetPassword />} />
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="/conversations" element={<Conversations />} />
          <Route path="/conversations/:id" element={<ConversationDetail />} />
          <Route path="/enquiries" element={<Enquiries key="contact" type="contact" />} />
          <Route path="/erp-estimates" element={<ErpEstimates />} />
          <Route path="/posts" element={<Posts />} />
          <Route path="/posts/new" element={<PostForm key="new" />} />
          <Route path="/posts/:id" element={<PostForm />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/culture" element={<Culture />} />
          <Route path="/careers" element={<Careers />} />
          <Route path="/job-applications" element={<JobApplications />} />
          <Route path="/users" element={<Users />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
