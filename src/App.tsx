import { useState, useEffect, lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
// Secondary pages load on demand so the dashboard's first download stays small.
const NotFound = lazy(() => import("./pages/NotFound"));
const Settings = lazy(() => import("./pages/Settings"));
const PromptDocs = lazy(() => import("./pages/PromptDocs"));
const Notebook = lazy(() => import("./pages/Notebook"));
const Workbench = lazy(() => import("./pages/Workbench"));
const Bookmarks = lazy(() => import("./pages/Bookmarks"));
const ToolsSheet = lazy(() => import("./pages/ToolsSheet"));
const SkillLibrary = lazy(() => import("./pages/SkillLibrary"));
const GithubPicks = lazy(() => import("./pages/GithubPicks"));
const AiSkills = lazy(() => import("./pages/AiSkills"));
const Animations = lazy(() => import("./pages/Animations"));
const Models = lazy(() => import("./pages/Models"));
const SkillAtlasEntry = lazy(() => import("./pages/SkillAtlasEntry"));
const SuggestTool = lazy(() => import("./pages/SuggestTool"));
const Utilities = lazy(() => import("./pages/Utilities"));
const ConnectAgents = lazy(() => import("./pages/ConnectAgents"));
const Admin = lazy(() => import("./pages/Admin"));
const MascotGallery = lazy(() => import("./pages/MascotGallery"));
const ShareCard = lazy(() => import("./pages/ShareCard"));
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { MigrationPrompt } from "./components/MigrationPrompt";
import { testNeonConnection } from "./utils/neonTest";
import { toast } from "@/hooks/use-toast";
import { DatabaseSetupHelper } from "./components/DatabaseSetupHelper";
import { initAuth, migrateAnonymousTools, isLoggedIn } from "./services/authService";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { checkMigrationNeeded } from "./utils/migrationUtils";
import { Button } from "@/components/ui/button";
import { AIProviderProvider } from "@/contexts/AIProviderContext";
import { AIModelSelector } from "@/components/AIModelSelector";

import { LoadingAnimation } from "@/components/ui/LoadingAnimation";

const queryClient = new QueryClient();

const App = () => {
  const [showMigration, setShowMigration] = useState(false);
  const [neonError, setNeonError] = useState<string | null>(null);
  const [showDbSetup, setShowDbSetup] = useState(false);
  const [showDevTools, setShowDevTools] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for development mode keyboard shortcut
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Alt+D to show DevTools
      if (e.ctrlKey && e.altKey && e.code === "KeyD") {
        setShowDevTools(!showDevTools);
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showDevTools]);

  useEffect(() => {
    // Test Neon DB connection
    const testConnection = async () => {
      console.log("============== NEON DB CONNECTION TEST ==============");
      await initAuth();

      // Signed-out visitors only browse the shared catalog: no account database to check.
      // The checks below run in the background, once per browser session, and never hold
      // up the page (they used to add 2-3 s to every reload).
      if (!(await isLoggedIn()) || sessionStorage.getItem("db-checked")) {
        setIsLoading(false);
        return;
      }
      console.log("Testing Neon DB connection...");

      try {
        const result = await testNeonConnection();
        if (result.success && !result.needsSetup) sessionStorage.setItem("db-checked", "1");
        
        console.log("Connection test result:", result);
        
        if (result.needsSetup) {
          console.log("Neon DB needs setup. Database tables missing.");
          setShowDbSetup(true);
        } else {
          console.log("Database appears to be properly set up.");
          setShowDbSetup(false);
          
          // Only check for migration if database is set up and connected
          if (result.success) {
            // Check if migration is needed
            const migrationNeeded = await checkMigrationNeeded();
            if (migrationNeeded) {
              console.log("Migration needed - showing dialog");
              setShowMigration(true);
            } else {
              console.log("No migration needed");
            }
          }
        }
        
        if (!result.success) {
          console.error("Failed to connect to Neon DB. Check your configuration.");
          setNeonError("Could not reach the database. Check the console for details.");
          toast({
            title: "Database connection error",
            description: "Failed to connect to the database. Using local storage instead.",
            variant: "destructive",
          });
        } else if (!result.needsSetup) {
          console.log("Neon DB connection test passed!");
          // Try to migrate any tools created with the old 'anonymous' user ID
          try {
            console.log("Checking for tools to migrate from anonymous user...");
            const migratedTools = await migrateAnonymousTools();
            if (migratedTools) {
              console.log("Successfully migrated tools from anonymous user ID");
              toast({
                title: "Tools Recovered",
                description: "Previously created tools have been recovered.",
              });
            }
          } catch (migrationError) {
            console.error("Error during tool migration:", migrationError);
          }
        }
      } catch (error) {
        console.error("Error testing Neon DB connection:", error);
        setNeonError("Could not check the database connection. Check the console for details.");
      } finally {
        setIsLoading(false);
      }
      console.log("=====================================================");
    };

    testConnection();
  }, []);

  // Function to force a connection recheck
  const recheckConnection = async () => {
    console.log("Rechecking Neon DB connection...");
    setIsLoading(true);
    try {
      const result = await testNeonConnection();
      if (result.needsSetup) {
        setShowDbSetup(true);
      } else {
        setShowDbSetup(false);
        
        // Check migration after database is set up
        if (result.success) {
          const migrationNeeded = await checkMigrationNeeded();
          setShowMigration(migrationNeeded);
        }
      }
      
      if (result.success && !result.needsSetup) {
        toast({
          title: "Database Connected",
          description: "Successfully connected to your database.",
        });
      }
    } catch (error) {
      console.error("Error rechecking connection:", error);
    } finally {
      setIsLoading(false);
    }
  };
  
  // Reset migration state (for testing)
  const resetMigrationState = () => {
    localStorage.removeItem('migration-completed');
    toast({
      title: "Migration State Reset",
      description: "Migration state has been reset. Reload to show migration dialog.",
    });
    // Recheck after a short delay to allow the toast to display
    setTimeout(recheckConnection, 1000);
  };

  void isLoading;

  return (
    <QueryClientProvider client={queryClient}>
      <AIProviderProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          
          {/* Migration Dialog */}
          <Dialog open={showMigration} onOpenChange={setShowMigration}>
            <DialogContent className="sm:max-w-md">
              <DialogTitle>Migrate Your Tools</DialogTitle>
              <DialogDescription>
                Migrate your existing tools from this browser to your account
              </DialogDescription>
              <MigrationPrompt onComplete={() => {
                setShowMigration(false);
              }} />
            </DialogContent>
          </Dialog>

          {/* Database Setup Dialog */}
          <Dialog open={showDbSetup} onOpenChange={setShowDbSetup}>
            <DialogContent className="sm:max-w-2xl">
              <DialogTitle>Database Setup Required</DialogTitle>
              <DialogDescription>
                Your database needs setup before you can use it
              </DialogDescription>
              <DatabaseSetupHelper 
                onComplete={() => setShowDbSetup(false)} 
                onRefresh={recheckConnection}
              />
            </DialogContent>
          </Dialog>

          {/* Developer Tools (hidden by default, press Ctrl+Alt+D to show) */}
          {showDevTools && (
            <div className="fixed bottom-4 right-4 z-50 bg-slate-900 p-4 rounded-md shadow-lg border border-slate-700">
              <h3 className="text-white text-sm font-medium mb-2">Developer Tools</h3>
              <div className="space-y-2">
                <Button 
                  size="sm" 
                  variant="destructive" 
                  onClick={resetMigrationState}
                  className="w-full text-xs"
                >
                  Reset Migration State
                </Button>
                <Button 
                  size="sm" 
                  variant="secondary" 
                  onClick={recheckConnection}
                  className="w-full text-xs"
                >
                  Recheck Connection
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => setShowDevTools(false)}
                  className="w-full text-xs"
                >
                  Close
                </Button>
              </div>
            </div>
          )}

          {/* Neon Error Alert */}
          {neonError && (
            <div className="fixed top-4 right-4 z-50 bg-red-100 border-l-4 border-red-500 text-red-700 p-4 max-w-md rounded shadow-md">
              <div className="flex">
                <div className="py-1">
                  <svg className="h-6 w-6 text-red-500 mr-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div>
                  <p className="font-bold">Database Connection Error</p>
                  <p className="text-sm">{neonError}</p>
                  <p className="text-sm mt-2">Using local storage for data persistence.</p>
                </div>
              </div>
            </div>
          )}

          <Suspense fallback={<LoadingAnimation />}>
          <Routes>
            <Route path="/" element={<Index />} />
          <Route path="/favorites" element={<Index />} />
          <Route path="/recent" element={<Index />} />
          <Route path="/categories" element={<Index />} />
          <Route path="/category/:slug" element={<Index />} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/prompts" element={<ProtectedRoute><PromptDocs /></ProtectedRoute>} />
            <Route path="/notebook" element={<ProtectedRoute><Notebook /></ProtectedRoute>} />
            <Route path="/workbench" element={<ProtectedRoute><Workbench /></ProtectedRoute>} />
            <Route path="/bookmarks" element={<ProtectedRoute><Bookmarks /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
<Route path="/sheet" element={<ToolsSheet />} />
            <Route path="/skills" element={<SkillLibrary />} />
            <Route path="/github" element={<GithubPicks />} />
            <Route path="/animations" element={<Animations />} />
            <Route path="/models" element={<Models />} />
            <Route path="/skill-atlas" element={<AiSkills />} />
            <Route path="/skill-atlas/:id" element={<SkillAtlasEntry />} />
            <Route path="/suggest" element={<SuggestTool />} />
            <Route path="/utilities" element={<Utilities />} />
            <Route path="/ai-skills" element={<AiSkills />} />
            <Route path="/connect" element={<ConnectAgents />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            {import.meta.env.DEV && <Route path="/dev/mascots" element={<MascotGallery />} />}
          {import.meta.env.DEV && <Route path="/dev/share-card" element={<ShareCard />} />}
          <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </TooltipProvider>
      </AIProviderProvider>
    </QueryClientProvider>
  );
};

export default App;
