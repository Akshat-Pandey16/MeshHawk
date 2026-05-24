import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { RedirectIfAuthed, RequireAuth } from "@/components/layout/RouteGuards";
import { AnalysisPage } from "@/features/analysis/AnalysisPage";
import { ReportPage } from "@/features/analysis/ReportPage";
import { LoginPage } from "@/features/auth/LoginPage";
import { SignupPage } from "@/features/auth/SignupPage";
import { CapturesPage } from "@/features/captures/CapturesPage";
import { UploadPage } from "@/features/captures/UploadPage";
import { HomePage } from "@/features/home/HomePage";
import { LiveScanPage } from "@/features/live/LiveScanPage";
import { NotFoundPage } from "@/features/system/NotFoundPage";

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: "/", element: <HomePage /> },
      {
        element: <RedirectIfAuthed />,
        children: [
          { path: "/login", element: <LoginPage /> },
          { path: "/signup", element: <SignupPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: "/captures", element: <CapturesPage /> },
          { path: "/captures/new", element: <UploadPage /> },
          { path: "/captures/:captureId", element: <AnalysisPage /> },
          { path: "/captures/:captureId/report", element: <ReportPage /> },
          { path: "/live", element: <LiveScanPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
