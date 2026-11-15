import { createBrowserRouter } from "react-router";
import { SiteLayout } from "./SiteLayout";
import HomePage from "../pages/HomePage";
import { PrivacyPage, TermsPage } from "../pages/LegalPage";
import {
  BusinessPage,
  HowItWorksPage,
  NotFoundPage,
  ProductPage,
  StudentPage,
} from "../pages/ExperiencePages";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: SiteLayout,
    children: [
      { index: true, Component: HomePage },
      { path: "product", Component: ProductPage },
      { path: "student", Component: StudentPage },
      { path: "business", Component: BusinessPage },
      { path: "how-it-works", Component: HowItWorksPage },
      { path: "terms", Component: TermsPage },
      { path: "privacy", Component: PrivacyPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);
