import { Component, inject, OnInit } from '@angular/core';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { EducationService } from '../../services/education/education.service';
import { ExperienceService } from '../../services/experience/experience.service';
import { ToastrService } from 'ngx-toastr';
import { NgxSpinnerService } from 'ngx-spinner';
import { SocketService } from '../../services/socket/socket.service';
import { ServicesService } from '../../services/service/services.service';
import { ProjectsService } from '../../services/projects/projects.service';
import { SkillsService } from '../../services/skills/skills.service';
import { FeedbackService } from '../../services/feedback/feedback.service';
import { VisitorService } from '../../services/visitor/visitor.service';
import { BackupService } from '../../services/backup/backup.service';

interface DataBackup {
  sectionTitle: string;
  totalItems: number;
  activeItems: number;
  inactiveItems: number;
}

@Component({
  selector: 'app-data-backup',
  imports: [],
  templateUrl: './data-backup.component.html',
  styleUrl: './data-backup.component.scss'
})
export class DataBackupComponent implements OnInit {
  dataBackupTable: DataBackup[] = [];

  private educationService = inject(EducationService);
  private experienceService = inject(ExperienceService);
  private servicesService = inject(ServicesService);
  private projectService = inject(ProjectsService);
  private skillsService = inject(SkillsService);
  private feedbackService = inject(FeedbackService);
  private visitorService = inject(VisitorService);
  private backupService = inject(BackupService);

  private toastr = inject(ToastrService);
  private spinner = inject(NgxSpinnerService);
  private socketService = inject(SocketService);
  private destroy$ = new Subject<void>();

  educations: any[] = [];
  experiences: any[] = [];
  services: any[] = [];
  projectCategories: any[] = [];
  projects: any[] = [];
  skillCategories: any[] = [];
  skills: any[] = [];
  feedbacks: any[] = [];
  visitors: any[] = [];

  ngOnInit(): void {
    // this.dataBackupTable = [
    //   { sectionTitle: 'Education', totalItems: 0, activeItems: 0, inactiveItems: 0 },
    //   { sectionTitle: 'Experience', totalItems: 0, activeItems: 0, inactiveItems: 0 },
    //   { sectionTitle: 'Services', totalItems: 0, activeItems: 0, inactiveItems: 0 },
    //   { sectionTitle: 'Projects Categories', totalItems: 0, activeItems: 0, inactiveItems: 0 },
    //   { sectionTitle: 'Projects', totalItems: 0, activeItems: 0, inactiveItems: 0 },
    //   { sectionTitle: 'Skills Categories', totalItems: 0, activeItems: 0, inactiveItems: 0 },
    //   { sectionTitle: 'Skills', totalItems: 0, activeItems: 0, inactiveItems: 0 },
    //   { sectionTitle: 'Visitor', totalItems: 0, activeItems: 0, inactiveItems: 0 },
    //   { sectionTitle: 'Feedback', totalItems: 0, activeItems: 0, inactiveItems: 0 }
    // ]

    this.loadAllData();
    this.socketService
      .onRefreshOrDataUpdated(['educations', 'education', 'experiences', 'experience', 'services', 'service', 'project-category', 'project-categories', 'projects', 'project', 'skill-category', 'skill-categories', 'skills', 'skill', 'feedbacks', 'feedback', 'visitors', 'visitor'])
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.loadAllData());
  }

  loadAllData(): void {
    this.spinner.show();
    forkJoin({
      educations: this.educationService.getEducation(),
      experiences: this.experienceService.getExperience(),
      services: this.servicesService.getServices(),
      projectCategories: this.projectService.getProjectCategories(),
      projects: this.projectService.getProjectsAll(),
      skillCategories: this.skillsService.getSkillCategories(),
      skills: this.skillsService.getSkillsAll(),
      feedbacks: this.feedbackService.getFeedbacks(),
      visitors: this.visitorService.getVisitor()
    }).subscribe({
      next: (res: any) => {
        this.educations = res.educations?.educations || res.educations || [];
        this.experiences = res.experiences?.experiences || res.experiences || [];
        this.services = res.services?.services || res?.services || [];
        this.projectCategories = res.projectCategories?.categories || res?.projectCategories || [];
        this.projects = res.projects?.projects || res?.projects || [];
        this.skills = res.skills?.skills || res?.skills || [];
        this.skillCategories = res.skillCategories?.categories || res?.skillCategories || [];
        this.feedbacks = res.feedbacks?.feedback || res?.feedback || [];
        this.visitors = res.visitors?.Visitors || res?.Visitors || [];

        // Update total, active and inactive counts
        this.updateBackupCounts();

        this.spinner.hide();
      },
      error: (err: any) => {
        this.spinner.hide();
        this.toastr.error(err?.error?.message || 'Failed to load data. Please try again.');
      }
    });
  }

  updateBackupCounts(): void {
    const sections = [
      { sectionTitle: 'Education', data: this.educations },
      { sectionTitle: 'Experience', data: this.experiences },
      { sectionTitle: 'Services', data: this.services },
      { sectionTitle: 'Project Categories', data: this.projectCategories },
      { sectionTitle: 'Projects', data: this.projects },
      { sectionTitle: 'Skill Categories', data: this.skillCategories },
      { sectionTitle: 'Skills', data: this.skills },
      { sectionTitle: 'Visitor', data: this.visitors },
      { sectionTitle: 'Feedback', data: this.feedbacks }
    ];

    this.dataBackupTable = sections.map(section => {
      const data = section.data || [];
      return {
        sectionTitle: section.sectionTitle,
        totalItems: data.length,
        activeItems: data.filter((item: any) => item.isActive === true).length,
        inactiveItems: data.filter((item: any) => item.isActive === false).length
      };
    });
  }

  commonDownloadClick(section: string): void {
    switch (section) {
      case 'Education':
        if (this.educations.length === 0) {
          this.toastr.warning('No education data available to download.');
          return;
        }
        this.downloadBackup(this.educations, section);
        break;
      case 'Experience':
        if (this.experiences.length === 0) {
          this.toastr.warning('No experience data available to download.');
          return;
        }
        this.downloadBackup(this.experiences, section);
        break;
      case 'Services':
        if (this.services.length === 0) {
          this.toastr.warning('No services data available to download.');
          return;
        }
        this.downloadBackup(this.services, section);
        break;
      case 'Project Categories':
        if (this.projectCategories.length === 0) {
          this.toastr.warning('No project categories data available to download.');
          return;
        }
        this.downloadBackup(this.projectCategories, section);
        break;
      case 'Projects':
        if (this.projects.length === 0) {
          this.toastr.warning('No projects data available to download.');
          return;
        }
        this.downloadBackup(this.projects, section);
        break;
      case 'Skill Categories':
        if (this.skills.length === 0) {
          this.toastr.warning('No skill categories data available to download.');
          return;
        }
        this.downloadBackup(this.skillCategories, section);
        break;
      case 'Skills':
        if (this.skills.length === 0) {
          this.toastr.warning('No skills data available to download.');
          return;
        }
        this.downloadBackup(this.skills, section);
        break;
      case 'Visitor':
        if (this.visitors.length === 0) {
          this.toastr.warning('No visitor data available to download.');
          return;
        }
        const sortedVisitors = this.sortedArrayByDate(this.visitors);
        this.downloadBackup(sortedVisitors, section);
        break;
      case 'Feedback':
        if (this.feedbacks.length === 0) {
          this.toastr.warning('No feedback data available to download.');
          return;
        }
        this.downloadBackup(this.feedbacks, section);
        break;
      default:
        this.toastr.error('Invalid section selected.');
    }
  }

  sortedArrayByDate(array: any[]): any[] {
    return [...array].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  downloadBackup(data: any, fileNamePrefix: string): void {
    this.backupService.downloadJson(data, fileNamePrefix);
    this.toastr.success(`${fileNamePrefix} backup downloaded successfully`)
  }

  async downloadAllSectionsBackup(): Promise<void> {
    if (!this.dataBackupTable || this.dataBackupTable.length === 0) {
      return;
    }

    for (let i = 0; i < this.dataBackupTable.length; i++) {
      const item = this.dataBackupTable[i];

      // Trigger individual section download
      this.commonDownloadClick(item.sectionTitle);

      // Wait 400ms between each download to prevent browser multiple-download blocking
      if (i < this.dataBackupTable.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 400));
      }
    }
  }
}
