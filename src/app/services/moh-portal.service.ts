import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface Hospital {
  id: string;
  code: string;
  name: string;
  badge: string;
  category: string;
  hasEr: boolean;
  nssfFree: boolean;
  distance: string;
  waitTime: string;
  doctor: string;
  specialty: string;
  room: string;
  finalFee: string;
  availableBeds: number;
  referralStatus: string;
  nodeMode?: string;
  nodeUrl?: string;
  nodeOnline?: boolean;
  lastSyncLabel?: string;
}

export interface HospitalReferral {
  id: number;
  memberId: string;
  memberName: string;
  healthId: string;
  fromHospitalId: string;
  fromHospitalName: string;
  toHospitalId: string;
  toHospitalName: string;
  urgency: string;
  specialty: string;
  reason: string;
  status: string;
}

export interface Appointment {
  id: number;
  memberId: string;
  memberName: string;
  person: string;
  hospitalId: string;
  hospital: string;
  doctor: string;
  specialty: string;
  room: string;
  dateLabel: string;
  time: string;
  status: string;
  nssfFree: boolean;
  feeText: string;
  note?: string;
  queueNumber: string;
  checkedIn: boolean;
}

export interface AuditLog {
  id: number;
  memberId: string;
  hospitalName: string;
  hospitalTitle: string;
  detail: string;
  timestampLabel: string;
}

export interface NationalOpenData {
  source: string;
  hospitalDatasetId: string;
  nssfDatasetId: string;
  provincialHospitals: Array<{
    province: string;
    publicService: number;
    referrals: number;
    totalPatients: number;
    hospitalizedDays: number;
  }>;
  nssfStats: Array<{
    description: string;
    total: number;
    headOffices: number;
    provincialBranches: number;
  }>;
  environment: {
    province: string;
    tempC: number;
    condition: string;
    uvIndex: number;
    pm25: number;
    aqiStatus: string;
    advisory: string;
    live: boolean;
  };
  exchangeRate: {
    currency: string;
    rate: number;
    validDate: string;
    live: boolean;
  };
}

export interface HospitalPatientSummary {
  id: string;
  name: string;
  khmer: string;
  healthId: string;
  nationalId: string;
  blood: string;
  coverage: string;
  visitedHospitals: string[];
  latestDiagnosis: string;
  latestHospital: string;
  latestDate: string;
  recordsCount: number;
  alertsCount: number;
}

export interface SocialProtectionSummary {
  source: string;
  idPoorCoverages: Array<{
    id: string;
    household_id: string;
    status: string;
    program_record_ref: string;
    valid_until: string;
  }>;
  geoAreas: Array<{
    id: string;
    level: string;
    name_en: string;
    name_kh: string;
  }>;
  nssfCoverages: Array<{
    id: string;
    person_id: string;
    status: string;
    program_record_ref: string;
  }>;
  nssfPaymentStatuses: Array<{
    id: string;
    person_id: string;
    program: string;
    amount: string;
    currency: string;
    status: string;
    payment_ref: string;
  }>;
  mohLicenses: Array<{
    id: string;
    license_type: string;
    license_number: string;
    holder_id: string;
    status: string;
    expiry_date: string;
  }>;
}

export interface CitizenCoverageDetail {
  source: string;
  personId: string;
  nssfRef: string;
  idPoorRef: string;
  nssfEligible: boolean;
  idPoorEligible: boolean;
  hefEligible: boolean;
  nssfPaymentStatus: string;
  coverageLabel: string;
}

export interface PortalOverview {
  hospitalId: string;
  hospitals: Hospital[];
  appointments: Appointment[];
  referrals: HospitalReferral[];
  patients: HospitalPatientSummary[];
  stats: {
    totalAppointments: number;
    activeQueue: number;
    checkedIn: number;
    nssfCovered: number;
    sharedRecords: number;
    refillRequests: number;
    pendingReferrals: number;
  };
  refills: Array<{
    id: number;
    memberId: string;
    name: string;
    dose: string;
    hospital: string;
    refills: number;
  }>;
  auditLogs: AuditLog[];
  nationalOpenData?: NationalOpenData;
  socialProtection?: SocialProtectionSummary;
}

export interface CitizenProfile {
  id: string;
  name: string;
  khmer: string;
  age: string;
  gender: string;
  dob: string;
  healthId: string;
  nationalId: string;
  nssfNumber: string;
  blood: string;
  coverage: string;
  address: string;
  alerts: Array<{ title: string; detail: string; level: string }>;
  records: Array<{ id: number; date: string; title: string; doctor: string; hospital: string; note: string }>;
  labs: Array<{ id: number; name: string; date: string; result: string; status: string; hospital: string }>;
  vaccines: Array<{ name: string; dose: string; date: string; place: string; done: boolean }>;
  meds: Array<{ id: number; name: string; dose: string; schedule: string; refills: number; active: boolean; refillRequested?: boolean; hospital?: string }>;
  bills: Array<{ id: string; description: string; hospital: string; date: string; amount: string; paid: boolean; khqrRef?: string }>;
  visitedHospitals?: string[];
  sicknessTimeline?: Array<{
    type: 'Diagnosis' | 'Lab' | 'Medication';
    date: string;
    hospital: string;
    doctor: string;
    title: string;
    detail: string;
  }>;
}

export interface ClinicMessage {
  id: number;
  sender: 'doc' | 'me';
  text: string;
}

function resolveApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('api');
    if (param && param.trim()) {
      const clean = param.trim().replace(/\/+$/, '');
      const api = clean.endsWith('/api') ? clean : `${clean}/api`;
      window.localStorage.setItem('camhealth_api_url', api);
      return api;
    }
    const saved = window.localStorage.getItem('camhealth_api_url');
    if (saved) return saved;
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:8080/api';
    }
  }
  return 'https://camhealth-api-fopg.onrender.com/api';
}

@Injectable({ providedIn: 'root' })
export class MohPortalService {
  private readonly http = inject(HttpClient);
  readonly baseUrl = resolveApiBaseUrl();

  getOverview(hospitalId: string): Observable<PortalOverview> {
    return this.http.get<PortalOverview>(`${this.baseUrl}/portal/overview?hospitalId=${encodeURIComponent(hospitalId)}`);
  }

  updateAppointmentStatus(
    id: number,
    payload: { status?: string; dateLabel?: string; time?: string; note?: string }
  ): Observable<Appointment> {
    return this.http.patch<Appointment>(`${this.baseUrl}/appointments/${id}/status`, payload);
  }

  toggleCheckIn(id: number, checkedIn: boolean): Observable<Appointment> {
    return this.http.patch<Appointment>(`${this.baseUrl}/appointments/${id}/check-in`, { checkedIn });
  }

  getMessages(appointmentId: number): Observable<ClinicMessage[]> {
    return this.http.get<ClinicMessage[]>(`${this.baseUrl}/appointments/${appointmentId}/messages`);
  }

  sendClinicMessage(appointmentId: number, text: string): Observable<ClinicMessage[]> {
    return this.http.post<ClinicMessage[]>(`${this.baseUrl}/appointments/${appointmentId}/messages`, {
      sender: 'doc',
      text,
    });
  }

  lookupCitizen(query: string, hospitalName: string, actor: string): Observable<CitizenProfile> {
    return this.http.post<CitizenProfile>(`${this.baseUrl}/portal/patients/lookup`, {
      query,
      hospitalName,
      actor,
    });
  }

  getCitizenCoverage(personId: string): Observable<CitizenCoverageDetail> {
    return this.http.get<CitizenCoverageDetail>(`${this.baseUrl}/open-data/social-protection/${encodeURIComponent(personId)}`);
  }

  registerPatientVisit(payload: {
    hospitalId: string;
    healthIdOrNationalId?: string;
    fullName?: string;
    blood?: string;
    coverage?: string;
    diagnosis?: string;
    doctor?: string;
    note?: string;
  }): Observable<CitizenProfile> {
    return this.http.post<CitizenProfile>(`${this.baseUrl}/portal/patients/register-visit`, payload);
  }

  addMedicalRecord(
    memberId: string,
    payload: { hospital: string; doctor: string; title: string; date: string; note: string }
  ): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/portal/members/${memberId}/records`, payload);
  }

  addLabReport(
    memberId: string,
    payload: { hospital: string; name: string; date: string; result: string; status: string }
  ): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/portal/members/${memberId}/labs`, payload);
  }

  addPrescription(
    memberId: string,
    payload: { hospital: string; name: string; dose: string; schedule: string; refills: string }
  ): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/portal/members/${memberId}/prescriptions`, payload);
  }

  createReferral(payload: {
    memberId: string;
    fromHospitalId: string;
    toHospitalId: string;
    urgency: string;
    specialty: string;
    reason: string;
  }): Observable<HospitalReferral> {
    return this.http.post<HospitalReferral>(`${this.baseUrl}/portal/referrals`, payload);
  }

  respondReferral(id: number, status: string): Observable<HospitalReferral> {
    return this.http.patch<HospitalReferral>(`${this.baseUrl}/portal/referrals/${id}/respond`, { status });
  }

  updateHospitalCapacity(
    hospitalId: string,
    payload: { waitTime: string; availableBeds: number; referralStatus: string }
  ): Observable<Hospital> {
    return this.http.patch<Hospital>(`${this.baseUrl}/portal/hospitals/${hospitalId}/capacity`, payload);
  }

  fulfillRefill(id: number, hospital: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/portal/prescriptions/${id}/fulfill`, { hospital });
  }
}
