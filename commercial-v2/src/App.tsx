import { useAuth } from "./lib/auth";
import { navigate, usePath } from "./lib/router";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import { DashboardPage } from "./pages/DashboardPage";
import { ProfilePage } from "./pages/ProfilePage";
import { DirectoryPage } from "./pages/DirectoryPage";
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
import { useEffect } from "react";

export default function App(){
  const path=usePath();
  const {user,loading}=useAuth();

  useEffect(()=>{if(user?.roles.includes("ALUNO")){startNutritionNotificationRuntime();return()=>stopNutritionNotificationRuntime()}stopNutritionNotificationRuntime()},[user?.id]);

  if(loading)return <div className="center-screen"><div className="loader"/></div>;

  if(!user){
    if(path!=="/login"&&path!=="/register") setTimeout(()=>navigate("/login"),0);
    return path==="/register"?<RegisterPage/>:<LoginPage/>;
  }

  if(path==="/login"||path==="/register"||path==="/") setTimeout(()=>navigate("/app"),0);

  if(path==="/app/nutrition")return user.roles.includes("ALUNO")?<NutritionPage/>:<DashboardPage/>;
  if(path==="/app/guide")return user.roles.includes("ALUNO")?<GuidePage/>:<DashboardPage/>;
  if(path==="/app/hydration")return user.roles.includes("ALUNO")?<HydrationPage/>:<DashboardPage/>;
  if(path==="/app/profile")return <ProfilePage/>;
  if(path==="/app/directory")return user.roles.includes("ALUNO")?<DirectoryPage/>:<DashboardPage/>;
  if(path==="/app/assessment")return user.roles.includes("ALUNO")?<AssessmentPage/>:<DashboardPage/>;
  if(path==="/app/routine")return user.roles.includes("ALUNO")?<RoutinePage/>:<DashboardPage/>;
  if(path==="/app/plan")return <PlanPage/>;
  if(path==="/app/evolution")return user.roles.includes("ALUNO")?<EvolutionPage/>:<DashboardPage/>;
  if(path==="/app/trainer")return user.roles.includes("PERSONAL_TRAINER")?<TrainerPage/>:<DashboardPage/>;
  if(path==="/app/athlete")return user.roles.includes("PERSONAL_TRAINER")||user.roles.includes("ADMIN_MASTER")?<AthleteReviewPage/>:<DashboardPage/>;
  if(path==="/app/admin")return user.roles.includes("ADMIN_MASTER")?<AdminPage/>:<DashboardPage/>;

  return <DashboardPage/>;
}
