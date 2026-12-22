import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  Appointment,
  CitizenCoverageDetail,
  CitizenProfile,
  ClinicMessage,
  Hospital,
  HospitalReferral,
  MohPortalService,
  PortalOverview,
} from './services/moh-portal.service';

export type PortalTab = 'overview' | 'appointments' | 'cooperation' | 'ehr' | 'network' | 'security';

export interface HospitalBrand {
  initials: string;
  color: string;
  softBg: string;
  emblem: 'shield' | 'heart' | 'clinic' | 'leaf' | 'cross' | 'hub';
  portalUrl: string;
}

export interface PieSegment {
  labelEn: string;
  labelKm: string;
  value: number;
  pct: number;
  color: string;
  dashArray: string;
  dashOffset: number;
}

export interface TrendPoint {
  labelEn: string;
  labelKm: string;
  digital: number;
  waitMin: number;
  x: number;
  yDigital: number;
  yWait: number;
}

export interface ProvinceBar {
  nameEn: string;
  nameKm: string;
  patients: number;
  referrals: number;
  pct: number;
}

const PROVINCE_KM: Record<string, string> = {
  'Phnom Penh': 'ភ្នំពេញ',
  Battambang: 'បាត់ដំបង',
  'Siem Reap': 'សៀមរាប',
  'Kampong Cham': 'កំពង់ចាម',
  'Banteay Meanchey': 'បន្ទាយមានជ័យ',
  Kandal: 'កណ្តាល',
  Takeo: 'តាកែវ',
  'Prey Veng': 'ព្រៃវែង',
  Kampot: 'កំពត',
  'Kampong Thom': 'កំពង់ធំ',
  'Kampong Speu': 'កំពង់ស្ពឺ',
  'Svay Rieng': 'ស្វាយរៀង',
  'Preah Ang Duong Hospital': 'មន្ទីរពេទ្យព្រះអង្គឌួង',
  'Calmette Hospital': 'មន្ទីរពេទ្យកាល់ម៉ែត',
  'Khmer-Soviet Friendship Hospital': 'មន្ទីរពេទ្យមិត្តភាពខ្មែរ-សូវៀត',
  'National Pediatric Hospital': 'មន្ទីរពេទ្យកុមារជាតិ',
  'Preah Kossamak Hospital': 'មន្ទីរពេទ្យព្រះកុសុមៈ',
};

const HOSPITAL_KM: Record<string, string> = {
  'Tonle Basak community clinic': 'មណ្ឌលសុខភាពទន្លេបាសាក់',
  'Tonle Basak Clinic': 'គ្លីនិកទន្លេបាសាក់',
  'Chamkar Mon family clinic': 'គ្លីនិកគ្រួសារចំការមន',
  '7 Makara referral hospital': 'មន្ទីរពេទ្យបង្អែក ៧ មករា',
  'Daun Penh health center': 'មណ្ឌលសុខភាពដូនពេញ',
  'Chey Chumneah health post': 'ប៉ុស្តិ៍សុខភាពជ័យជំនះ',
  'Mean Chey referral hospital': 'មន្ទីរពេទ្យបង្អែកមានជ័យ',
  'Calmette Hospital': 'មន្ទីរពេទ្យកាល់ម៉ែត',
  'Khmer-Soviet Friendship Hospital': 'មន្ទីរពេទ្យមិត្តភាពខ្មែរ-សូវៀត',
  'National Pediatric Hospital': 'មន្ទីរពេទ្យកុមារជាតិ',
};

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly portalService = inject(MohPortalService);
  private syncTimer: ReturnType<typeof setInterval> | null = null;

  lang: 'en' | 'km' = 'en';
  activeTab: PortalTab = 'overview';
  selectedHospitalId = 'ALL';
  statusFilter = 'ALL';
  apptSearch = '';
  autoSync = true;
  lastSyncedAt = '';

  // Dashboard Chart Controls
  chartDatasetMode: 'national' | 'live' = 'national';
  trendRange: '6m' | '7d' = '6m';
  hoveredSliceIndex: number | null = null;
  hoveredPointIndex: number | null = null;

  // EHR Sub-navigation (clean tabbed UI)
  ehrViewTab: 'timeline' | 'labs' | 'meds' = 'timeline';
  ehrComposerTab: 'record' | 'lab' | 'rx' = 'record';

  // Ministry Security & Governance Controls
  globalConsentTtlMin = 15;
  securityEvents: Array<{
    time: string;
    actor: string;
    actionEn: string;
    actionKm: string;
    outcome: 'BLOCKED' | 'VERIFIED' | 'REVOKED';
  }> = [
    {
      time: 'Just now',
      actor: '7 Makara Hospital',
      actionEn: 'Blocked unconsented blood & pain lookup (PERSON-0001)',
      actionKm: 'រាំងខ្ទប់ការមើលប្រវត្តិជំងឺដោយគ្មានការអនុញ្ញាត (PERSON-0001)',
      outcome: 'BLOCKED',
    },
    {
      time: '2m ago',
      actor: 'CamDX QR Consent',
      actionEn: 'MAO Socheata unlocked 15-min Phone QR session',
      actionKm: 'ម៉ៅ សុជាតា បានអនុញ្ញាតស្កេន QR រយៈពេល ១៥ នាទី',
      outcome: 'VERIFIED',
    },
  ];

  overview: PortalOverview | null = null;
  loading = false;
  errorMsg = '';
  toastMsg = '';

  // Appointment Reschedule Modal
  editingAppt: Appointment | null = null;
  editDate = '';
  editTime = '';
  editNote = '';

  // Patient Chat Modal
  chatAppt: Appointment | null = null;
  chatMessages: ClinicMessage[] = [];
  chatInput = '';

  // Shared Citizen EHR Lookup
  lookupQuery = 'PERSON-0001';
  citizen: CitizenProfile | null = null;
  citizenCoverage: CitizenCoverageDetail | null = null;
  lookupError = '';

  // Walk-In Patient Registration Modal
  intakeOpen = false;
  intakeHealthId = '';
  intakeFullName = '';
  intakeBlood = 'O+';
  intakeCoverage = 'NSSF Member';
  intakeDiagnosis = '';
  intakeDoctor = 'Dr. KEO Sophea';
  intakeNote = '';

  // Add EHR Record / Lab / Prescription Forms
  recTitle = '';
  recDoctor = 'Dr. TEP Piseth';
  recNote = '';

  labName = '';
  labResult = '';
  labStatus = 'Normal';

  rxName = '';
  rxDose = '1 tablet';
  rxSchedule = 'After breakfast daily';
  rxRefills = '2';

  // Inter-Hospital Transfer / Referral Form
  refMemberId = 'sokha';
  refFromHospitalId = 'FACILITY-0001';
  refToHospitalId = 'FACILITY-0008';
  refUrgency = 'Urgent';
  refSpecialty = 'Internal Medicine';
  refReason = '';

  ngOnInit(): void {
    try {
      const saved = localStorage.getItem('camhealth_portal_lang');
      if (saved === 'km' || saved === 'en') {
        this.lang = saved;
      }
    } catch {
      // ignore storage access issues
    }
    this.loadOverview();
    this.lookupCitizen();
    this.syncTimer = setInterval(() => {
      if (this.autoSync && !this.loading) {
        this.silentRefresh();
      }
    }, 3000);
  }

  ngOnDestroy(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }
  }

  setLang(next: 'en' | 'km'): void {
    this.lang = next;
    try {
      localStorage.setItem('camhealth_portal_lang', next);
    } catch {
      // ignore
    }
  }

  t(en: string, km: string): string {
    return this.lang === 'km' ? km : en;
  }

  hospLabel(name: string): string {
    if (!name) return '';
    if (this.lang === 'en') return name;
    return HOSPITAL_KM[name] || PROVINCE_KM[name] || name;
  }

  private hospitalPortalUrl(query = ''): string {
    let root = 'https://spirit-hospital-portal.onrender.com';
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      if (host === 'localhost' || host === '127.0.0.1') {
        root = 'http://localhost:4300';
      } else if (host.endsWith('github.io')) {
        root = 'https://sovannphoumhun77-hub.github.io/spirit-hospital-portal';
      }
    }
    return query ? `${root}/?${query}` : root;
  }

  hospitalBrand(idOrName: string): HospitalBrand {
    const key = (idOrName || '').toLowerCase();
    if (key === 'all' || !key) {
      return {
        initials: 'MoH',
        color: '#059669',
        softBg: '#ecfdf5',
        emblem: 'hub',
        portalUrl: this.hospitalPortalUrl(),
      };
    }
    if (key.includes('0008') || key.includes('makara')) {
      return {
        initials: '7M',
        color: '#057a55',
        softBg: '#ecfdf5',
        emblem: 'shield',
        portalUrl: this.hospitalPortalUrl('hospital=FACILITY-0008'),
      };
    }
    if (key.includes('0004') || key.includes('daun penh')) {
      return {
        initials: 'DP',
        color: '#0284c7',
        softBg: '#eff6ff',
        emblem: 'heart',
        portalUrl: this.hospitalPortalUrl('hospital=FACILITY-0004'),
      };
    }
    if (key.includes('0001') || key.includes('basak')) {
      return {
        initials: 'TB',
        color: '#7c3aed',
        softBg: '#f5f3ff',
        emblem: 'clinic',
        portalUrl: this.hospitalPortalUrl('hospital=FACILITY-0001'),
      };
    }
    if (key.includes('0002') || key.includes('chamkar')) {
      return {
        initials: 'CM',
        color: '#0d9488',
        softBg: '#f0fdfa',
        emblem: 'leaf',
        portalUrl: this.hospitalPortalUrl('hospital=FACILITY-0002'),
      };
    }
    if (key.includes('0005') || key.includes('chumneah')) {
      return {
        initials: 'CC',
        color: '#e11d48',
        softBg: '#fff1f2',
        emblem: 'heart',
        portalUrl: this.hospitalPortalUrl('hospital=FACILITY-0005'),
      };
    }
    if (key.includes('0020') || key.includes('mean chey')) {
      return {
        initials: 'MC',
        color: '#d97706',
        softBg: '#fffbeb',
        emblem: 'shield',
        portalUrl: this.hospitalPortalUrl('hospital=FACILITY-0020'),
      };
    }
    if (key.includes('calmette')) {
      return {
        initials: 'CM',
        color: '#1d4ed8',
        softBg: '#eff6ff',
        emblem: 'cross',
        portalUrl: this.hospitalPortalUrl('hospital=FACILITY-0008'),
      };
    }
    if (key.includes('soviet') || key.includes('russian')) {
      return {
        initials: 'KS',
        color: '#dc2626',
        softBg: '#fef2f2',
        emblem: 'cross',
        portalUrl: this.hospitalPortalUrl('hospital=FACILITY-0008'),
      };
    }
    if (key.includes('pediatric')) {
      return {
        initials: 'NP',
        color: '#d97706',
        softBg: '#fffbeb',
        emblem: 'heart',
        portalUrl: this.hospitalPortalUrl('hospital=FACILITY-0004'),
      };
    }
    const clean = idOrName.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'MH';
    return {
      initials: clean,
      color: '#334155',
      softBg: '#f8fafc',
      emblem: 'clinic',
      portalUrl: this.hospitalPortalUrl(),
    };
  }

  get selectedBrand(): HospitalBrand {
    return this.hospitalBrand(this.selectedHospitalId === 'ALL' ? 'ALL' : this.currentHospitalName);
  }

  get transferFromHospital(): Hospital | null {
    const hs = this.overview?.hospitals ?? [];
    return hs.find((h) => h.id === this.refFromHospitalId) ?? hs[0] ?? null;
  }

  get transferToHospital(): Hospital | null {
    const hs = this.overview?.hospitals ?? [];
    return hs.find((h) => h.id === this.refToHospitalId) ?? hs[1] ?? hs[0] ?? null;
  }

  selectMemberNode(h: Hospital): void {
    this.selectedHospitalId = this.selectedHospitalId === h.id ? 'ALL' : h.id;
    this.loadOverview();
  }

  get pageTitle(): string {
    switch (this.activeTab) {
      case 'overview':
        return this.t('National Clearing Dashboard', 'ផ្ទាំងគ្រប់គ្រងបណ្តាញសុខាភិបាល');
      case 'appointments':
        return this.t('Patient Queue & Visits', 'ជួររង់ចាំ និងការណាត់ជួប');
      case 'cooperation':
        return this.t('Cross-Hospital Clearing & Referrals', 'ការផ្ទេរអ្នកជំងឺឆ្លងមន្ទីរពេទ្យ');
      case 'ehr':
        return this.t('Citizen Health Records', 'ប្រវត្តិសុខភាពជាតិ');
      case 'network':
        return this.t('Participating Member Hospitals', 'បណ្តាញមន្ទីរពេទ្យសមាជិក');
      case 'security':
        return this.t('Zero-Trust Privacy & Security', 'សុវត្ថិភាព និងភាពឯកជន CamDX');
    }
  }

  get currentHospitalName(): string {
    if (this.selectedHospitalId === 'ALL' || !this.overview) {
      return this.t('All MoH Hospitals', 'គ្រប់មន្ទីរពេទ្យក្រសួង');
    }
    const found = this.overview.hospitals.find((h) => h.id === this.selectedHospitalId);
    return found ? found.name : this.t('All MoH Hospitals', 'គ្រប់មន្ទីរពេទ្យក្រសួង');
  }

  get filteredAppointments(): Appointment[] {
    if (!this.overview) return [];
    const term = this.apptSearch.trim().toLowerCase();
    return this.overview.appointments.filter((a) => {
      const statusOk = this.statusFilter === 'ALL' || a.status === this.statusFilter;
      if (!statusOk) return false;
      if (!term) return true;
      return (
        a.memberName.toLowerCase().includes(term) ||
        a.person.toLowerCase().includes(term) ||
        a.hospital.toLowerCase().includes(term) ||
        a.doctor.toLowerCase().includes(term) ||
        a.queueNumber.toLowerCase().includes(term)
      );
    });
  }

  get tierSummary(): { tier1: number; tier2: number; tier3: number } {
    const hs = this.overview?.hospitals ?? [];
    let tier1 = 0;
    let tier2 = 0;
    let tier3 = 0;
    for (const h of hs) {
      const b = (h.badge || h.category || '').toLowerCase();
      if (b.includes('national') || b.includes('tier 3')) tier3++;
      else if (b.includes('referral') || b.includes('tier 2')) tier2++;
      else tier1++;
    }
    return { tier1, tier2, tier3 };
  }

  // =========================================================
  // VISUAL ANALYTICS DATA (SVG PIE, LINE GRAPH, PROVINCE BARS)
  // =========================================================

  get pieTotalCases(): number {
    if (this.chartDatasetMode === 'national') {
      return 12480;
    }
    return this.pieSegments.reduce((sum, s) => sum + s.value, 0);
  }

  get pieSegments(): PieSegment[] {
    const raw =
      this.chartDatasetMode === 'national'
        ? [
            { labelEn: 'Diabetes & Chronic', labelKm: 'ជំងឺទឹកនោមផ្អែម និងរ៉ាំរ៉ៃ', value: 3994, color: '#10b981' },
            { labelEn: 'Hypertension & Heart', labelKm: 'លើសឈាម និងបេះដូង', value: 3245, color: '#3b82f6' },
            { labelEn: 'Fever & Dengue', labelKm: 'គ្រុនក្តៅ និងគ្រុនឈាម', value: 2246, color: '#f59e0b' },
            { labelEn: 'Maternal & Child', labelKm: 'មាតា និងកុមារ', value: 1747, color: '#8b5cf6' },
            { labelEn: 'General Check-up', labelKm: 'ពិនិត្យសុខភាពទូទៅ', value: 1248, color: '#06b6d4' },
          ]
        : this.buildLiveDiseaseBreakdown();

    const total = raw.reduce((s, r) => s + r.value, 0) || 1;
    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    let cumulativePct = 0;

    return raw.map((item) => {
      const pct = Math.round((item.value / total) * 100);
      const frac = item.value / total;
      const segLen = Math.max(frac * circumference - 2, 2);
      const dashOffset = -(cumulativePct * circumference);
      cumulativePct += frac;
      return {
        ...item,
        pct,
        dashArray: `${segLen.toFixed(2)} ${circumference.toFixed(2)}`,
        dashOffset: Number(dashOffset.toFixed(2)),
      };
    });
  }

  private buildLiveDiseaseBreakdown(): Array<{ labelEn: string; labelKm: string; value: number; color: string }> {
    const appts = this.overview?.appointments ?? [];
    const patients = this.overview?.patients ?? [];
    let diabetes = 0;
    let cardio = 0;
    let pediatric = 0;
    let internal = 0;
    let general = 0;

    for (const a of appts) {
      const sp = (a.specialty + ' ' + (a.note ?? '')).toLowerCase();
      if (sp.includes('diabet') || sp.includes('endocrin')) diabetes++;
      else if (sp.includes('cardio') || sp.includes('heart')) cardio++;
      else if (sp.includes('pediat')) pediatric++;
      else if (sp.includes('internal')) internal++;
      else general++;
    }
    for (const p of patients) {
      const dg = (p.latestDiagnosis || '').toLowerCase();
      if (dg.includes('diabet')) diabetes++;
      else if (dg.includes('heart') || dg.includes('hypert')) cardio++;
      else if (dg.includes('pediat')) pediatric++;
      else if (dg.includes('fever') || dg.includes('dengue')) internal++;
      else general++;
    }

    if (diabetes + cardio + pediatric + internal + general === 0) {
      return [
        { labelEn: 'Diabetes & Chronic', labelKm: 'ជំងឺទឹកនោមផ្អែម និងរ៉ាំរ៉ៃ', value: 3, color: '#10b981' },
        { labelEn: 'Cardiology & BP', labelKm: 'លើសឈាម និងបេះដូង', value: 2, color: '#3b82f6' },
        { labelEn: 'Pediatric Care', labelKm: 'កុមារ', value: 1, color: '#8b5cf6' },
        { labelEn: 'General & Referral', labelKm: 'ពិនិត្យទូទៅ', value: 2, color: '#06b6d4' },
      ];
    }

    return [
      { labelEn: 'Diabetes & Chronic', labelKm: 'ជំងឺទឹកនោមផ្អែម និងរ៉ាំរ៉ៃ', value: Math.max(diabetes, 1), color: '#10b981' },
      { labelEn: 'Cardiology & BP', labelKm: 'លើសឈាម និងបេះដូង', value: Math.max(cardio, 1), color: '#3b82f6' },
      { labelEn: 'Fever & Internal', labelKm: 'គ្រុនក្តៅ និងជំងឺទូទៅ', value: Math.max(internal, 1), color: '#f59e0b' },
      { labelEn: 'Pediatric Care', labelKm: 'មាតា និងកុមារ', value: Math.max(pediatric, 1), color: '#8b5cf6' },
      { labelEn: 'General Check-up', labelKm: 'ពិនិត្យសុខភាពទូទៅ', value: Math.max(general, 1), color: '#06b6d4' },
    ];
  }

  get trendPoints(): TrendPoint[] {
    const raw =
      this.trendRange === '6m'
        ? [
            { labelEn: 'Jul', labelKm: 'កក្កដា', digital: 1420, waitMin: 145 },
            { labelEn: 'Aug', labelKm: 'សីហា', digital: 2050, waitMin: 112 },
            { labelEn: 'Sep', labelKm: 'កញ្ញា', digital: 2790, waitMin: 78 },
            { labelEn: 'Oct', labelKm: 'តុលា', digital: 3480, waitMin: 46 },
            { labelEn: 'Nov', labelKm: 'វិច្ឆិកា', digital: 4160, waitMin: 24 },
            { labelEn: 'Dec', labelKm: 'ធ្នូ', digital: 4890, waitMin: 15 },
          ]
        : [
            { labelEn: 'Mon', labelKm: 'ច័ន្ទ', digital: 620, waitMin: 22 },
            { labelEn: 'Tue', labelKm: 'អង្គារ', digital: 740, waitMin: 19 },
            { labelEn: 'Wed', labelKm: 'ពុធ', digital: 810, waitMin: 18 },
            { labelEn: 'Thu', labelKm: 'ព្រហ', digital: 790, waitMin: 17 },
            { labelEn: 'Fri', labelKm: 'សុក្រ', digital: 910, waitMin: 15 },
            { labelEn: 'Sat', labelKm: 'សៅរ៍', digital: 680, waitMin: 14 },
            { labelEn: 'Sun', labelKm: 'អាទិត្យ', digital: 530, waitMin: 12 },
          ];

    const leftPad = 42;
    const rightPad = 24;
    const topPad = 24;
    const height = 165;
    const plotW = 540 - leftPad - rightPad;
    const maxDigital = Math.max(...raw.map((r) => r.digital), 1);
    const maxWait = 160;

    return raw.map((item, idx) => {
      const x = leftPad + (idx * plotW) / Math.max(raw.length - 1, 1);
      const yDigital = topPad + height - (item.digital / (maxDigital * 1.12)) * height;
      const yWait = topPad + height - (item.waitMin / maxWait) * height;
      return {
        ...item,
        x: Number(x.toFixed(1)),
        yDigital: Number(yDigital.toFixed(1)),
        yWait: Number(yWait.toFixed(1)),
      };
    });
  }

  get digitalLinePath(): string {
    return this.trendPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.yDigital}`).join(' ');
  }

  get digitalAreaPath(): string {
    const pts = this.trendPoints;
    if (pts.length === 0) return '';
    const line = this.digitalLinePath;
    return `${line} L${pts[pts.length - 1].x},189 L${pts[0].x},189 Z`;
  }

  get waitLinePath(): string {
    return this.trendPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.yWait}`).join(' ');
  }

  get provinceBars(): ProvinceBar[] {
    const live = this.overview?.nationalOpenData?.provincialHospitals ?? [];
    const source =
      live.length > 0
        ? live
            .slice()
            .sort((a, b) => b.totalPatients - a.totalPatients)
            .slice(0, 6)
            .map((p) => ({
              nameEn: p.province,
              nameKm: PROVINCE_KM[p.province] || p.province,
              patients: Math.round(p.totalPatients),
              referrals: Math.round(p.referrals),
            }))
        : [
            { nameEn: 'Phnom Penh', nameKm: 'ភ្នំពេញ', patients: 48620, referrals: 5120 },
            { nameEn: 'Kampong Cham', nameKm: 'កំពង់ចាម', patients: 44180, referrals: 4360 },
            { nameEn: 'Battambang', nameKm: 'បាត់ដំបង', patients: 41205, referrals: 3057 },
            { nameEn: 'Banteay Meanchey', nameKm: 'បន្ទាយមានជ័យ', patients: 36983, referrals: 1823 },
            { nameEn: 'Siem Reap', nameKm: 'សៀមរាប', patients: 34210, referrals: 2640 },
            { nameEn: 'Kandal', nameKm: 'កណ្តាល', patients: 29850, referrals: 2180 },
          ];

    const maxP = Math.max(...source.map((s) => s.patients), 1);
    return source.map((s) => ({
      ...s,
      pct: Math.round((s.patients / maxP) * 100),
    }));
  }

  get securityStats(): {
    verified: number;
    blocked: number;
    revoked: number;
    blockRatePct: number;
    verifiedDash: string;
    blockedDash: string;
    blockedOffset: number;
  } {
    const verified =
      (this.overview?.auditLogs?.length ?? 0) +
      this.securityEvents.filter((e) => e.outcome === 'VERIFIED').length;
    const blocked = this.securityEvents.filter((e) => e.outcome === 'BLOCKED').length;
    const revoked = this.securityEvents.filter((e) => e.outcome === 'REVOKED').length;
    const total = Math.max(verified + blocked, 1);
    const circ = 2 * Math.PI * 52;
    const verLen = (verified / total) * circ;
    const blkLen = Math.max(circ - verLen, 0);
    return {
      verified,
      blocked,
      revoked,
      blockRatePct: Math.round((verified / total) * 100),
      verifiedDash: `${verLen.toFixed(1)} ${circ.toFixed(1)}`,
      blockedDash: `${blkLen.toFixed(1)} ${circ.toFixed(1)}`,
      blockedOffset: Number((-verLen).toFixed(1)),
    };
  }

  statusText(status: string): string {
    if (this.lang === 'en') return status;
    switch (status) {
      case 'ALL':
        return 'ទាំងអស់';
      case 'Confirmed':
        return 'បានបញ្ជាក់';
      case 'Doctor Updated':
        return 'គ្រូពេទ្យកែប្រែ';
      case 'Completed':
        return 'បានបញ្ចប់';
      case 'Missed':
        return 'ខកខាន';
      case 'Cancelled':
        return 'បានបោះបង់';
      case 'Pending':
        return 'រង់ចាំ';
      case 'Accepted':
        return 'បានទទួល';
      case 'Declined':
        return 'បដិសេធ';
      default:
        return status;
    }
  }

  // =========================================================
  // HUB SYNC & ACTIONS
  // =========================================================

  private stampSync(): void {
    const now = new Date();
    this.lastSyncedAt = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  silentRefresh(): void {
    this.portalService.getOverview(this.selectedHospitalId).subscribe({
      next: (data) => {
        this.overview = data;
        this.errorMsg = '';
        this.stampSync();
      },
    });
  }

  loadOverview(): void {
    this.loading = true;
    this.errorMsg = '';
    this.portalService.getOverview(this.selectedHospitalId).subscribe({
      next: (data) => {
        this.overview = data;
        this.loading = false;
        this.stampSync();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = this.t(
          `Cannot reach Spring Boot API at ${this.portalService.baseUrl}.`,
          `មិនអាចភ្ជាប់ទៅ Spring Boot API (${this.portalService.baseUrl}) បានទេ។`
        );
      },
    });
  }

  onHospitalChange(): void {
    this.loadOverview();
  }

  setStatus(appt: Appointment, status: string): void {
    this.portalService.updateAppointmentStatus(appt.id, { status }).subscribe({
      next: () => {
        this.showToast(
          this.t(
            `Updated ${appt.queueNumber} (${appt.memberName}) → ${status}`,
            `បានកែប្រែលេខ ${appt.queueNumber} (${appt.memberName}) → ${this.statusText(status)}`
          )
        );
        this.loadOverview();
      },
    });
  }

  toggleCheckIn(appt: Appointment): void {
    const next = !appt.checkedIn;
    this.portalService.toggleCheckIn(appt.id, next).subscribe({
      next: () => {
        this.showToast(
          this.t(
            `Queue ${appt.queueNumber} ${next ? 'checked in' : 'check-in cleared'}`,
            `លេខរង់ចាំ ${appt.queueNumber} ${next ? 'បានស្កេនចូល' : 'បានដកចេញ'}`
          )
        );
        this.loadOverview();
      },
    });
  }

  callNextPatient(): void {
    const next = this.filteredAppointments.find((a) => a.status === 'Confirmed');
    if (!next) {
      this.showToast(this.t('No waiting Confirmed patients.', 'មិនមានអ្នកជំងឺកំពុងរង់ចាំទេ។'));
      return;
    }
    this.portalService.toggleCheckIn(next.id, true).subscribe({
      next: () => {
        this.portalService
          .updateAppointmentStatus(next.id, {
            status: 'Doctor Updated',
            note: `Now serving at ${next.hospital} • ${next.room || 'Clinic Room'}`,
          })
          .subscribe({
            next: () => {
              this.showToast(
                this.t(
                  `Called ${next.queueNumber} (${next.memberName})`,
                  `បានហៅលេខ ${next.queueNumber} (${next.memberName})`
                )
              );
              this.loadOverview();
            },
          });
      },
    });
  }

  openPatientEhr(appt: Appointment): void {
    this.activeTab = 'ehr';
    this.lookupCitizen(appt.memberId || appt.memberName);
  }

  exportCsv(): void {
    const rows = this.filteredAppointments;
    const header = ['Queue', 'Patient', 'CareCircle', 'Hospital', 'Doctor', 'Date', 'Time', 'Fee', 'Status', 'CheckedIn'];
    const lines = [
      header.join(','),
      ...rows.map((a) =>
        [
          a.queueNumber,
          a.memberName,
          a.person,
          a.hospital,
          a.doctor,
          a.dateLabel,
          a.time,
          a.feeText,
          a.status,
          a.checkedIn ? 'Yes' : 'No',
        ]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'camhealth_appointments_report.csv';
    link.click();
    URL.revokeObjectURL(url);
    this.showToast(this.t(`Exported ${rows.length} rows to CSV`, `បានទាញយក ${rows.length} ជួរ ជា CSV`));
  }

  simulateUnauthorizedAccess(): void {
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    this.securityEvents.unshift({
      time: now,
      actor: 'Unverified Clinic #992',
      actionEn: 'Blocked unconsented blood & pain lookup (PERSON-0001)',
      actionKm: 'រាំងខ្ទប់ការលួចមើលឈាម និងប្រវត្តិជំងឺដោយគ្មាន QR/ម្រាមដៃ',
      outcome: 'BLOCKED',
    });
    this.showToast(
      this.t(
        'BLOCKED (403): Citizen QR / Fingerprint consent required',
        'បានរាំងខ្ទប់ (403)៖ ត្រូវការការអនុញ្ញាត QR ឬម្រាមដៃពីអ្នកជំងឺ'
      )
    );
  }

  revokeAllHospitalSessions(): void {
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    this.securityEvents.unshift({
      time: now,
      actor: 'MoH Security Officer',
      actionEn: 'Revoked all active 15-min hospital consent tokens',
      actionKm: 'បានបិទសិទ្ធិមើលទិន្នន័យ ១៥ នាទីទាំងអស់ទូទាំងប្រទេស',
      outcome: 'REVOKED',
    });
    this.showToast(
      this.t('All active clinic sessions revoked', 'បានបិទរាល់ការចូលមើលរបស់គ្លីនិកទាំងអស់')
    );
  }

  openReschedule(appt: Appointment): void {
    this.editingAppt = appt;
    this.editDate = appt.dateLabel;
    this.editTime = appt.time;
    this.editNote = appt.note ?? '';
  }

  saveReschedule(): void {
    if (!this.editingAppt) return;
    this.portalService
      .updateAppointmentStatus(this.editingAppt.id, {
        status: 'Doctor Updated',
        dateLabel: this.editDate,
        time: this.editTime,
        note: this.editNote,
      })
      .subscribe({
        next: () => {
          this.showToast(this.t(`Schedule synced for ${this.editingAppt?.memberName}`, `បានផ្ញើការកែប្រែទៅ App ទូរស័ព្ទ`));
          this.editingAppt = null;
          this.loadOverview();
        },
      });
  }

  openChat(appt: Appointment): void {
    this.chatAppt = appt;
    this.portalService.getMessages(appt.id).subscribe((msgs) => {
      this.chatMessages = msgs;
    });
  }

  sendReply(): void {
    const text = this.chatInput.trim();
    if (!text || !this.chatAppt) return;
    this.chatInput = '';
    this.portalService.sendClinicMessage(this.chatAppt.id, text).subscribe((msgs) => {
      this.chatMessages = msgs;
    });
  }

  lookupCitizen(quickId?: string): void {
    if (quickId) this.lookupQuery = quickId;
    const q = this.lookupQuery.trim();
    if (!q) return;
    this.lookupError = '';
    this.citizenCoverage = null;
    this.portalService.lookupCitizen(q, this.currentHospitalName, 'MoH Hub').subscribe({
      next: (profile) => {
        this.citizen = profile;
        if (profile.healthId?.startsWith('PERSON-')) {
          this.portalService.getCitizenCoverage(profile.healthId).subscribe({
            next: (cov) => (this.citizenCoverage = cov),
            error: () => (this.citizenCoverage = null),
          });
        }
        this.loadOverview();
      },
      error: () => {
        this.citizen = null;
        this.citizenCoverage = null;
        this.lookupError = this.t(
          `No citizen found for "${q}". Try PERSON-0001, PERSON-0116, PERSON-0038.`,
          `រកមិនឃើញព័ត៌មាន "${q}" ទេ។ សូមសាកល្បង PERSON-0001 ឬ PERSON-0116។`
        );
      },
    });
  }

  submitRecord(): void {
    if (!this.citizen || !this.recTitle.trim()) return;
    this.portalService
      .addMedicalRecord(this.citizen.id, {
        hospital: this.selectedHospitalId === 'ALL' ? '7 Makara referral hospital' : this.currentHospitalName,
        doctor: this.recDoctor.trim() || 'Dr. TEP Piseth',
        title: this.recTitle.trim(),
        date: '12 Dec 2026',
        note: this.recNote.trim() || 'Clinical update',
      })
      .subscribe(() => {
        this.recTitle = '';
        this.recNote = '';
        this.showToast(this.t('Record saved & synced', 'បានរក្សាទុកកំណត់ត្រាជំងឺ'));
        this.lookupCitizen(this.citizen!.healthId);
      });
  }

  submitLab(): void {
    if (!this.citizen || !this.labName.trim() || !this.labResult.trim()) return;
    this.portalService
      .addLabReport(this.citizen.id, {
        hospital: this.selectedHospitalId === 'ALL' ? '7 Makara referral hospital' : this.currentHospitalName,
        name: this.labName.trim(),
        date: '12 Dec 2026',
        result: this.labResult.trim(),
        status: this.labStatus,
      })
      .subscribe(() => {
        this.labName = '';
        this.labResult = '';
        this.showToast(this.t('Lab report published', 'បានបញ្ចូលលទ្ធផលពិនិត្យ'));
        this.lookupCitizen(this.citizen!.healthId);
      });
  }

  submitPrescription(): void {
    if (!this.citizen || !this.rxName.trim()) return;
    this.portalService
      .addPrescription(this.citizen.id, {
        hospital: this.selectedHospitalId === 'ALL' ? '7 Makara referral hospital' : this.currentHospitalName,
        name: this.rxName.trim(),
        dose: this.rxDose.trim(),
        schedule: this.rxSchedule.trim(),
        refills: this.rxRefills,
      })
      .subscribe(() => {
        this.rxName = '';
        this.showToast(this.t('Prescription issued', 'បានចេញវេជ្ជបញ្ជា'));
        this.lookupCitizen(this.citizen!.healthId);
      });
  }

  submitReferral(): void {
    if (this.refFromHospitalId === this.refToHospitalId) {
      this.showToast(this.t('Choose two different hospitals.', 'សូមជ្រើសរើសមន្ទីរពេទ្យពីរផ្សេងគ្នា។'));
      return;
    }
    this.portalService
      .createReferral({
        memberId: this.refMemberId,
        fromHospitalId: this.refFromHospitalId,
        toHospitalId: this.refToHospitalId,
        urgency: this.refUrgency,
        specialty: this.refSpecialty,
        reason: this.refReason.trim() || 'Specialist consultation',
      })
      .subscribe(() => {
        this.refReason = '';
        this.showToast(this.t('Transfer cleared via MoH Hub', 'ការផ្ទេរឆ្លងមន្ទីរពេទ្យបានជោគជ័យ'));
        this.loadOverview();
      });
  }

  respondReferral(ref: HospitalReferral, status: 'Accepted' | 'Declined' | 'Completed'): void {
    this.portalService.respondReferral(ref.id, status).subscribe(() => {
      this.showToast(this.t(`Transfer #${ref.id} → ${status}`, `ការផ្ទេរ #${ref.id} → ${this.statusText(status)}`));
      this.loadOverview();
    });
  }

  saveCapacity(h: Hospital): void {
    this.portalService
      .updateHospitalCapacity(h.id, {
        waitTime: h.waitTime,
        availableBeds: Number(h.availableBeds),
        referralStatus: h.referralStatus,
      })
      .subscribe(() => {
        this.showToast(this.t(`${h.name} synced`, `បានធ្វើបច្ចុប្បន្នភាព ${h.name}`));
        this.loadOverview();
      });
  }

  dispenseRefill(id: number, medName: string): void {
    const hospital = this.selectedHospitalId === 'ALL' ? 'MoH Partner Pharmacy' : this.currentHospitalName;
    this.portalService.fulfillRefill(id, hospital).subscribe(() => {
      this.showToast(this.t(`Dispensed ${medName}`, `បានបើកថ្នាំ ${medName}`));
      this.loadOverview();
    });
  }

  submitPatientIntake(): void {
    const hospId = this.selectedHospitalId === 'ALL' ? 'FACILITY-0001' : this.selectedHospitalId;
    if (!this.intakeHealthId.trim() && !this.intakeFullName.trim()) {
      this.showToast(this.t('Enter Health ID or Full Name.', 'សូមបញ្ចូលលេខសុខភាព ឬឈ្មោះ។'));
      return;
    }
    this.portalService
      .registerPatientVisit({
        hospitalId: hospId,
        healthIdOrNationalId: this.intakeHealthId.trim(),
        fullName: this.intakeFullName.trim(),
        blood: this.intakeBlood,
        coverage: this.intakeCoverage,
        diagnosis: this.intakeDiagnosis.trim(),
        doctor: this.intakeDoctor.trim(),
        note: this.intakeNote.trim(),
      })
      .subscribe({
        next: (profile) => {
          this.citizen = profile;
          this.lookupQuery = profile.healthId;
          this.intakeOpen = false;
          this.intakeHealthId = '';
          this.intakeFullName = '';
          this.intakeDiagnosis = '';
          this.intakeNote = '';
          this.activeTab = 'ehr';
          this.showToast(this.t(`${profile.name} registered`, `បានចុះឈ្មោះ ${profile.name}`));
          this.loadOverview();
        },
        error: () => {
          this.showToast(this.t('Registration failed.', 'មិនអាចចុះឈ្មោះបានទេ។'));
        },
      });
  }

  private showToast(msg: string): void {
    this.toastMsg = msg;
    setTimeout(() => {
      if (this.toastMsg === msg) this.toastMsg = '';
    }, 3200);
  }
}
