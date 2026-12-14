import { useAuth } from "./lib/auth";
import { navigate, usePath } from "./lib/router";
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from "./pages/AuthPages";
import { DashboardPage } from "./pages/DashboardPage";
import { ProfilePage } from "./pages/ProfilePage";
import { DirectoryPage } from "./pages/DirectoryPage";
import { ManualPlanPage } from "./pages/ManualPlanPage";
import { IntakePage } from "./pages/IntakePage";
import { AssessmentPage } from "./pages/AssessmentPage";
import { RoutinePage } from "./pages/RoutinePage";
import { PlanPage } from "./pages/PlanPage";
import { EvolutionPage } from "./pages/EvolutionPage";
import { TrainerPage } from "./pages/TrainerPage";
import { AthleteReviewPage } from "./pages/AthleteReviewPage";
import { AdminPage } from "./pages/AdminPage";
import { NutritionPage } from "./pages/NutritionPage";
import { GuidePage } from "./pages/GuidePage";
import { HydrationPage } from "./pages/HydrationPage";
import { startNutritionNotificationRuntime, stopNutritionNotificationRuntime } from "./lib/nutrition-notifications";
import { startTrainingNotificationRuntime, stopTrainingNotificationRuntime } from "./lib/training-notifications";
import { startRequestNotificationRuntime, stopRequestNotificationRuntime } from "./lib/request-notifications";
import { useEffect } from "react";
import { startMessageRuntime, stopMessageRuntime } from "./lib/messages";
import { MessagesPage } from "./pages/MessagesPage";
import { EventsPage } from "./pages/EventsPage";
import { startEventRuntime, stopEventRuntime } from "./lib/events";
import { LegalGatePage, LegalPage } from "./pages/PrivacyPages";

export default function App(){
  const path=usePath();
  const {user,loading}=useAuth();

  useEffect(()=>{
    if(user&&(user.roles.includes("ALUNO")||user.roles.includes("PERSONAL_TRAINER"))){startMessageRuntime();return()=>stopMessageRuntime()}
    stopMessageRuntime();
  },[user?.id]);

  useEffect(()=>{
    if(user?.roles.includes("ALUNO")){
      startNutritionNotificationRuntime();
      startTrainingNotificationRuntime();
      startRequestNotificationRuntime();
      startEventRuntime();
      return()=>{
        stopEventRuntime();
        stopNutritionNotificationRuntime();
        stopTrainingNotificationRuntime();
        stopRequestNotificationRuntime();
      };
    }
    stopNutritionNotificationRuntime();
    stopTrainingNotificationRuntime();
    stopRequestNotificationRuntime();
    stopEventRuntime();
  },[user?.id]);

  // Textos legais abrem com ou sem login.
  if(path==="/privacidade")return <LegalPage kind="privacy"/>;
  if(path==="/termos")return <LegalPage kind="terms"/>;

  if(loading)return <div className="center-screen"><div className="loader"/></div>;

  if(!user){
    if(path==="/register")return <RegisterPage/>;
    if(path==="/forgot-password")return <ForgotPasswordPage/>;
    if(path==="/reset-password")return <ResetPasswordPage/>;
    if(path!=="/login") setTimeout(()=>navigate("/login"),0);
    return <LoginPage/>;
  }

  if(path==="/login"||path==="/register"||path==="/forgot-password"||path==="/reset-password"||path==="/") setTimeout(()=>navigate("/app"),0);

  // Conta antiga ou texto atualizado: aceitar Termos e Política antes de continuar.
  if(user.legalPending)return <LegalGatePage/>;

  if(path==="/app/nutrition")return user.roles.includes("ALUNO")?<NutritionPage/>:<DashboardPage/>;
  if(path==="/app/guide")return user.roles.includes("ALUNO")?<GuidePage/>:<DashboardPage/>;
  if(path==="/app/hydration")return user.roles.includes("ALUNO")?<HydrationPage/>:<DashboardPage/>;
  if(path==="/app/profile")return <ProfilePage/>;
  if(path==="/app/events")return user.roles.includes("ALUNO")||user.roles.includes("PERSONAL_TRAINER")?<EventsPage key={window.location.search}/>:<DashboardPage/>;
  if(path==="/app/messages")return user.roles.includes("ALUNO")||user.roles.includes("PERSONAL_TRAINER")?<MessagesPage/>:<DashboardPage/>;
  if(path==="/app/directory")return user.roles.includes("ALUNO")?<DirectoryPage/>:<DashboardPage/>;
  if(path==="/app/intake")return <IntakePage key={window.location.search}/>;
  if(path==="/app/assessment"&&user.roles.includes("ALUNO")&&new URLSearchParams(window.location.search).has("intake")&&new URLSearchParams(window.location.search).get("athlete")===user.id)return <AssessmentPage key={window.location.search}/>;
  if(path==="/app/assessment")return user.roles.includes("PERSONAL_TRAINER")||user.roles.includes("ADMIN_MASTER")?<AssessmentPage key={window.location.search}/>:<DashboardPage/>;
  if(path==="/app/routine")return user.roles.includes("PERSONAL_TRAINER")||user.roles.includes("ADMIN_MASTER")?<RoutinePage/>:<DashboardPage/>;
  if(path==="/app/manual-plan")return user.roles.includes("PERSONAL_TRAINER")?<ManualPlanPage key={window.location.search}/>:<DashboardPage/>;
  if(path==="/app/plan")return <PlanPage key={window.location.search}/>;
  if(path==="/app/evolution")return user.roles.some(role=>["ALUNO","PERSONAL_TRAINER","ADMIN_MASTER"].includes(role))?<EvolutionPage/>:<DashboardPage/>;
  if(path==="/app/trainer")return user.roles.includes("PERSONAL_TRAINER")?<TrainerPage key={window.location.search}/>:<DashboardPage/>;
  if(path==="/app/athlete")return user.roles.includes("PERSONAL_TRAINER")||user.roles.includes("ADMIN_MASTER")?<AthleteReviewPage key={window.location.search}/>:<DashboardPage/>;
  if(path==="/app/admin")return user.roles.includes("ADMIN_MASTER")?<AdminPage/>:<DashboardPage/>;

  return <DashboardPage/>;
}
