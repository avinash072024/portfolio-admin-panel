import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { ProjectsService } from '../../services/projects/projects.service';
import { SocketService } from '../../services/socket/socket.service';
import { ToastrService } from 'ngx-toastr';
import { NgxSpinnerService } from 'ngx-spinner';
import { ThemeService } from '../../services/theme/theme.service';
import { BackupService } from '../../services/backup/backup.service';
import { PaginationComponent } from '../../components/pagination/pagination.component';
import { TooltipDirective } from '../../directives/tooltip/tooltip.directive';
import { Constants } from '../../models/constants';

declare var $: any;

interface Category {
  _id: string;
  name: string;
}

interface Project {
  _id: string;
  title: string;
  category: Category;
  completedYear: string;
  desc: string[];
  image?: string;
  tools: string[];
  link?: string;
  showOnResume: boolean;
  isActive?: boolean;
}

@Component({
  selector: 'app-project',
  imports: [CommonModule, RouterLink, FormsModule, PaginationComponent, TooltipDirective],
  templateUrl: './project.component.html',
  styleUrl: './project.component.scss'
})
export class ProjectComponent implements OnInit, OnDestroy {
  protected readonly Math = Math;
  projects: Project[] = [];
  PROJECT_IMAGE_URL: string = Constants.PROJECT_IMAGE_URL;
  // pagination state
  page: number = 1;
  limit: number = 5;
  total: number = 0;
  totalPages: number = 1;
  projectService = inject(ProjectsService);
  backupService = inject(BackupService);
  themeService = inject(ThemeService);
  toastr = inject(ToastrService);
  spinner = inject(NgxSpinnerService);
  router = inject(Router);
  route = inject(ActivatedRoute);
  showDeleteModal: boolean = false;
  deletingProjectId!: string;
  deletingProjectTitle!: string;
  searchTerm: string = '';

  // Bulk delete
  selectedIds: Set<string> = new Set();
  showBulkDeleteModal: boolean = false;
  bulkStatusToSet = false;
  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();
  socketService = inject(SocketService);

  confirmDeleteStatement: string = Constants.DELETE_CONFIRM_STATEMENT1;
  confirmBulkDeleteStatement: string = Constants.DELETE_CONFIRM_STATEMENT2;

  delelteStatement1: string = Constants.DELETE_STATEMENT1;
  delelteStatement2: string = Constants.DELETE_STATEMENT2;
  delelteStatement3: string = Constants.DELETE_STATEMENT3;

  onSearch(): void {
    this.searchSubject.next(this.searchTerm);
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.page = 1;
    this.getProjects();
  }

  ngOnInit(): void {
    this.page = Number(this.route.snapshot.queryParamMap.get('page')) || 1;
    this.getProjects();
    this.subscribeToSocketUpdates();

    this.searchSubject.pipe(
      debounceTime(500),
      distinctUntilChanged()
    ).subscribe(() => {
      this.page = 1;
      this.getProjects();
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  getProjects(silent: boolean = false): void {
    if (!silent) {
      this.spinner.show();
      this.selectedIds.clear();
    }
    this.projectService.getAllProjects(this.page, this.limit, this.searchTerm).subscribe({
      next: (res: any) => {
        if (res.success) {
          this.projects = res?.projects || [];
          this.page = res.page || this.page;
          this.limit = res.limit || this.limit;
          this.total = res.total || 0;
          this.totalPages = res.totalPages || Math.max(1, Math.ceil(this.total / this.limit));
          this.spinner.hide()
        } else {
          // this.toasterService.showError('Error');
          this.spinner.hide();
          this.toastr.error("Error");
        }
      },
      error: (err: any) => {
        // this.toasterService.showError(err.message)
        this.spinner.hide();
        // this.toastr.error(err.message);
        this.toastr.error(err?.error?.message || 'Failed to load projects. Please try again.');
      },
    })
  }

  changePage(newPage: number) {
    if (newPage < 1 || newPage > this.totalPages || newPage === this.page) return;
    this.page = newPage;
    this.getProjects();
  }

  private subscribeToSocketUpdates(): void {
    this.socketService
      .onRefreshOrDataUpdated(['projects', 'project'])
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.getProjects(true);
      });
  }

  setLimit(newLimit: number) {
    if (newLimit === this.limit) return;
    this.limit = newLimit;
    this.page = 1;
    this.getProjects();
  }

  get pages(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  onEdit(project: Project) {
    // navigate to add-edit page with project id for editing
    this.router.navigate(['/projects/edit', project._id], { queryParams: { page: this.page } });
  }

  // onDelete(id: string) {
  //   // fallback method (kept for API compatibility) — opens the modal
  //   this.openDeleteModal(id, 'this project');
  // }

  openDeleteModal(id: string, title: string) {
    this.deletingProjectId = id;
    this.deletingProjectTitle = title;
    this.showBulkDeleteModal = false;
    $('#DeleteConfirmationModal').modal('show');
  }

  closeDeleteModal() {
    this.showDeleteModal = false;
    this.deletingProjectId = '';
    this.deletingProjectTitle = '';
    document.body.style.overflow = '';
    $('#DeleteConfirmationModal').modal('hide');
  }

  confirmDelete() {
    this.toastr.clear();
    this.spinner.show();
    this.projectService.deleteProject(this.deletingProjectId).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.closeDeleteModal();
          this.getProjects();
          this.spinner.hide();
          this.toastr.success(res?.message);
        } else {
          this.spinner.hide();
          this.toastr.error(res?.message);
        }
      },
      error: (err: any) => {
        this.spinner.hide();
        // this.toastr.error(err?.message);
        this.toastr.error(err?.error?.message || err?.message || 'Failed to delete project. Please try again.');
      }
    })
  }

  get allSelected(): boolean {
    return this.projects.length > 0 && this.projects.every(p => this.selectedIds.has(p._id));
  }

  toggleSelectAll(): void {
    if (this.allSelected) {
      this.projects.forEach(p => this.selectedIds.delete(p._id));
    } else {
      this.projects.forEach(p => this.selectedIds.add(p._id));
    }
  }

  toggleSelect(id: string): void {
    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
    } else {
      this.selectedIds.add(id);
    }
  }

  updateProjectStatus(project: Project): void {
    this.toastr.clear();
    const isActive = project.isActive === false;
    this.spinner.show();
    this.projectService.updateProjectStatus(project._id, isActive).subscribe({
      next: (res: any) => {
        this.spinner.hide();
        if (res?.success) {
          this.getProjects(true);
          this.toastr.success(res?.message);
        } else {
          this.toastr.error(res?.message);
        }
      },
      error: (err: any) => {
        this.spinner.hide();
        this.toastr.error(err?.error?.message || err?.message || 'Failed to update status. Please try again.');
      }
    });
  }

  updateProjectVisibility(project: Project): void {
    this.toastr.clear();
    const showOnResume = project.showOnResume === false;
    this.spinner.show();
    this.projectService.updateProjectVisibility(project._id, showOnResume).subscribe({
      next: (res: any) => {
        this.spinner.hide();
        if (res?.success) {
          this.getProjects(true);
          this.toastr.success(res?.message);
        } else {
          this.toastr.error(res?.message);
        }
      },
      error: (err: any) => {
        this.spinner.hide();
        this.toastr.error(err?.error?.message || err?.message || 'Failed to update status. Please try again.');
      }
    });
  }

  openBulkDeleteModal(): void {
    if (this.selectedIds.size === 0) return;
    this.showBulkDeleteModal = true;
    $('#DeleteConfirmationModal').modal('show');
  }

  closeBulkDeleteModal(): void {
    this.showBulkDeleteModal = false;
    document.body.style.overflow = '';
    $('#DeleteConfirmationModal').modal('hide');
  }

  confirmBulkDelete(): void {
    this.toastr.clear();
    this.spinner.show();
    const ids = Array.from(this.selectedIds);
    this.projectService.deleteMultipleProjects(ids).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.closeBulkDeleteModal();
          this.selectedIds.clear();
          this.page = 1;
          this.getProjects();
          this.spinner.hide();
          this.toastr.success(res?.message);
        } else {
          this.spinner.hide();
          this.toastr.error(res?.message);
        }
      },
      error: (err: any) => {
        this.spinner.hide();
        this.toastr.error(err?.error?.message || err?.message || 'Failed to delete projects. Please try again.');
      }
    });
  }
}