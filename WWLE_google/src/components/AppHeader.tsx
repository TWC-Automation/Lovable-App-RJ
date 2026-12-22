import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  HelpCircle,
  History,
  Home,
  Loader2,
  LogOut,
  MonitorPlay,
  Settings,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { exportSlidesToPdf } from "@/lib/exportSlidesPdf";
import { FileSpreadsheet, FileText } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { sheetFileName } from "@/lib/template-sheet/build";
import { exportTemplateSheetPdf } from "@/lib/template-sheet/export-pdf";
import { exportTemplateSheetXlsx } from "@/lib/template-sheet/export-xlsx";
import {
  downloadPublishedSourceImagesPdf,
  downloadPublishedTemplatePdf,
} from "@/lib/template-sheet/published";
import { Images } from "lucide-react";
import { CURRENT_TEMPLATE_BASE_NAME, getCurrentTemplateSheets } from "@/lib/template-sheet/current";

import { useAppState, formatQuarter } from "@/lib/appState";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useQueryClient } from "@tanstack/react-query";
import { signOutSession } from "@/integrations/firebase/client";
import { ArchiveDialog } from "@/components/archive/ArchiveDialog";
import { ThemeToggle } from "@/components/ThemeToggle";

export function AppHeader() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: appState } = useAppState();
  const { user, isAdmin } = useCurrentUser();
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [archiveOpen, setArchiveOpen] = useState(false);
  const isExporting = exportProgress !== null;
  const [templateBusy, setTemplateBusy] = useState<
    "pdf" | "xlsx" | "published-template" | "published-sources" | null
  >(null);
  const quarterLabel = formatQuarter(appState);
  const navRef = useRef<HTMLElement | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const update = () => {
      setCanLeft(el.scrollLeft > 1);
      setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    };
    // Mouse wheels scroll vertically; translate that into sideways scrolling.
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", update);
      el.removeEventListener("wheel", onWheel);
      observer.disconnect();
    };
  }, []);

  const scrollNav = (delta: number) => {
    navRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleTemplateExport = async (kind: "pdf" | "xlsx") => {
    if (templateBusy) return;
    setTemplateBusy(kind);
    try {
      const sheets = await getCurrentTemplateSheets();
      if (kind === "pdf") {
        exportTemplateSheetPdf(sheets, sheetFileName(CURRENT_TEMPLATE_BASE_NAME, "pdf"));
      } else {
        await exportTemplateSheetXlsx(sheets, sheetFileName(CURRENT_TEMPLATE_BASE_NAME, "xlsx"));
      }
      toast.success(`Downloaded the ${kind === "pdf" ? "PDF" : "Excel"} template`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not build the file");
    } finally {
      setTemplateBusy(null);
    }
  };

  const handlePublishedExport = async (kind: "published-template" | "published-sources") => {
    if (templateBusy) return;
    setTemplateBusy(kind);
    try {
      if (kind === "published-template") await downloadPublishedTemplatePdf();
      else await downloadPublishedSourceImagesPdf();
      toast.success(
        kind === "published-template"
          ? "Downloaded the published template"
          : "Downloaded the published source images",
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not build the file");
    } finally {
      setTemplateBusy(null);
    }
  };

  const handleExport = async () => {
    if (isExporting || !appState) return;
    setExportProgress({ current: 0, total: 0 });
    try {
      await exportSlidesToPdf({
        quarter: appState.currentQuarter,
        year: appState.currentYear,
        onProgress: (p) => setExportProgress(p),
      });
      toast.success("Exported presentation to PDF");
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Failed to export PDF");
    } finally {
      setExportProgress(null);
    }
  };

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    signOutSession();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-border bg-background">
      <div className="mx-auto flex h-full max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="relative flex min-w-0 flex-1 items-center">
          <nav
            ref={navRef}
            className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap py-1 [scrollbar-width:thin]"
          >
            <div className="flex w-max min-w-full items-center gap-1 [&>*]:shrink-0">
              <Link to="/" className="mr-auto flex items-center gap-3 pr-4">
                <BrandLogo variant="horizontal" height={22} className="dark:hidden" />
                <BrandLogo variant="horizontal-reverse" height={22} className="hidden dark:block" />
              </Link>
              <Link
                to="/"
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition",
                  path === "/"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Home size={14} />
                Home
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    disabled={isExporting || templateBusy !== null}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition",
                      "text-muted-foreground hover:bg-muted hover:text-foreground",
                      "disabled:cursor-not-allowed disabled:opacity-70",
                    )}
                  >
                    {isExporting ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        {exportProgress && exportProgress.total > 0
                          ? `Exporting ${exportProgress.current}/${exportProgress.total}…`
                          : "Preparing…"}
                      </>
                    ) : templateBusy ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Preparing…
                      </>
                    ) : (
                      <>
                        <Download size={14} />
                        Export
                      </>
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-72">
                  <DropdownMenuItem onSelect={() => void handleExport()}>
                    <MonitorPlay size={14} />
                    Presentation (PDF)
                  </DropdownMenuItem>
                  {isAdmin && (
                    <DropdownMenuItem onSelect={() => void handleTemplateExport("xlsx")}>
                      <FileSpreadsheet size={14} />
                      Current quarter – Excel template
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={() => void handleTemplateExport("pdf")}>
                    <FileText size={14} />
                    Current quarter – PDF template
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => void handlePublishedExport("published-template")}
                  >
                    <FileText size={14} />
                    Published template (original, PDF)
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => void handlePublishedExport("published-sources")}
                  >
                    <Images size={14} />
                    Published source images (PDF)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Link
                to="/present"
                search={{ slide: 0 }}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition",
                  path.startsWith("/present")
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <MonitorPlay size={14} />
                Present
              </Link>
              <Link
                to="/help"
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition",
                  path.startsWith("/help")
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <HelpCircle size={14} />
                Help
              </Link>
              {isAdmin && (
                <Link
                  to="/admin/users"
                  className={cn(
                    "ml-1 flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition",
                    path.startsWith("/admin/users")
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Settings size={14} />
                  Site Admin
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin/initiative-builder"
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold transition",
                    path.startsWith("/admin/initiative-builder")
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Wand2 size={14} />
                  Builder
                </Link>
              )}
              {quarterLabel && (
                <button
                  type="button"
                  onClick={() => setArchiveOpen(true)}
                  title="View archived quarters"
                  className="ml-2 flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm font-semibold text-foreground transition hover:bg-muted"
                >
                  <History size={14} />
                  {quarterLabel}
                </button>
              )}
              {user && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  className="ml-2 flex items-center gap-1.5 rounded-md px-2 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <LogOut size={14} />
                </button>
              )}
              <ThemeToggle />
            </div>
          </nav>
          {canLeft && (
            <button
              type="button"
              aria-label="Scroll menu left"
              onClick={() => scrollNav(-200)}
              className="absolute left-0 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-muted"
            >
              <ChevronLeft size={16} />
            </button>
          )}
          {canRight && (
            <button
              type="button"
              aria-label="Scroll menu right"
              onClick={() => scrollNav(200)}
              className="absolute right-0 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-muted"
            >
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      </div>
      <ArchiveDialog open={archiveOpen} onOpenChange={setArchiveOpen} />
    </header>
  );
}
