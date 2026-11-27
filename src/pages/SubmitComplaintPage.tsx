import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Home as HomeIcon,
  Loader2,
  MapPin,
  SearchCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { submitComplaintAtomic } from '../lib/firestoreService';
import { analyzeComplaintWithAi, type AiCategorizeResult } from '../lib/apiClient';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  LOCATION_TYPES,
  PSG_ACADEMIC_DEPARTMENTS,
  PSG_COLLEGE_BUILDINGS,
  PSG_HOSTELS,
  PSG_OTHER_FACILITIES,
  suggestDepartmentForCategory,
  type ComplaintCategory,
  type ComplaintPriority,
  type LocationType,
} from '../types/campus';
import { AuthGatePanel } from '../components/AuthGatePanel';
import { ToastBanner, type NoticeMessage } from '../components/ToastBanner';

const MIN_DESC = 20;
const MAX_DESC = 2000;

export function SubmitComplaintPage() {
  const { user, loading: authLoading } = useAuth();

  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [category, setCategory] = useState<ComplaintCategory>('Wi-Fi and Internet');
  const [priority, setPriority] = useState<ComplaintPriority>('Medium');
  const [assignedDepartment, setAssignedDepartment] = useState(
    suggestDepartmentForCategory('Wi-Fi and Internet')
  );
  const [description, setDescription] = useState('');

  // Location Type & Building/Room Number System
  const [locationType, setLocationType] = useState<LocationType>('College');
  const [collegeBuilding, setCollegeBuilding] = useState<string>(PSG_COLLEGE_BUILDINGS[0]);
  const [customCollegeBuilding, setCustomCollegeBuilding] = useState('');
  const [department, setDepartment] = useState<string>(PSG_ACADEMIC_DEPARTMENTS[0]);
  const [collegeFloor, setCollegeFloor] = useState('');
  const [collegeRoomNumber, setCollegeRoomNumber] = useState('');

  const [hostelName, setHostelName] = useState<string>(PSG_HOSTELS[0]);
  const [hostelBlock, setHostelBlock] = useState('');
  const [hostelFloor, setHostelFloor] = useState('');
  const [hostelRoomNumber, setHostelRoomNumber] = useState('');

  const [facilityName, setFacilityName] = useState<string>(PSG_OTHER_FACILITIES[0]);
  const [customFacilityName, setCustomFacilityName] = useState('');
  const [specificLocation, setSpecificLocation] = useState('');
  const [additionalLocationDetails, setAdditionalLocationDetails] = useState('');

  const [aiResult, setAiResult] = useState<AiCategorizeResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<NoticeMessage | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<{
    complaintId: string;
    locationSummary: string;
    assignedDepartment: string;
    isAnonymous: boolean;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setStudentName((prev) => prev || user.displayName || '');
      setStudentEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  const handleCategoryChange = (nextCategory: ComplaintCategory) => {
    setCategory(nextCategory);
    setAssignedDepartment(suggestDepartmentForCategory(nextCategory));
  };

  const handleAnalyzeWithAi = async () => {
    setNotice(null);
    if (!user) {
      setNotice({
        type: 'info',
        message: 'Sign in first to run AI complaint triage assistance.',
      });
      return;
    }
    if (description.trim().length < 10) {
      setNotice({
        type: 'error',
        message: 'Enter at least 10 characters in the description before analyzing with AI.',
      });
      return;
    }
    setAiLoading(true);
    try {
      const res = await analyzeComplaintWithAi(description, locationType);
      setAiResult(res);
      if (res.error) {
        setNotice({
          type: 'info',
          message: `${res.error} You can continue submitting manually.`,
        });
      }
    } catch {
      setNotice({
        type: 'info',
        message: 'AI suggestion service is currently unavailable. Manual category selection remains active.',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiSuggestions = () => {
    if (!aiResult) return;
    if (
      aiResult.suggestedCategory &&
      COMPLAINT_CATEGORIES.includes(aiResult.suggestedCategory as ComplaintCategory)
    ) {
      const cat = aiResult.suggestedCategory as ComplaintCategory;
      setCategory(cat);
      setAssignedDepartment(aiResult.suggestedDepartment || suggestDepartmentForCategory(cat));
    }
    if (
      aiResult.suggestedPriority &&
      COMPLAINT_PRIORITIES.includes(aiResult.suggestedPriority as ComplaintPriority)
    ) {
      setPriority(aiResult.suggestedPriority as ComplaintPriority);
    }
  };

  const validateForm = (): string | null => {
    const descLen = description.trim().length;
    if (descLen < MIN_DESC) {
      return `Please provide a clearer description (at least ${MIN_DESC} characters; currently ${descLen}).`;
    }
    if (descLen > MAX_DESC) {
      return `Description cannot exceed ${MAX_DESC} characters.`;
    }

    if (locationType === 'College') {
      const finalBuilding =
        collegeBuilding === '__other__' ? customCollegeBuilding.trim() : collegeBuilding.trim();
      if (!finalBuilding) return 'Please select or enter the college building name.';
      if (!department.trim()) return 'Please select the academic department.';
      if (!collegeFloor.trim()) return 'Please enter the floor number.';
      if (!collegeRoomNumber.trim()) return 'Please enter the classroom, lab, or room number.';
    } else if (locationType === 'Hostel') {
      if (!hostelName.trim()) return 'Please select the hostel name.';
      if (!hostelBlock.trim()) return 'Please enter the hostel block (e.g., A, B, C).';
      if (!hostelFloor.trim()) return 'Please enter the hostel floor number.';
      if (!hostelRoomNumber.trim()) return 'Please enter the hostel room number.';
    } else {
      const finalFacility =
        facilityName === '__other__' ? customFacilityName.trim() : facilityName.trim();
      if (!finalFacility) return 'Please enter the facility name.';
      if (!specificLocation.trim()) return 'Please enter the specific location inside the facility.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return; // Prevent duplicate clicks
    setNotice(null);

    if (!user) {
      setNotice({
        type: 'error',
        message: 'Please sign in below before submitting your complaint to the campus database.',
      });
      return;
    }

    const validationError = validateForm();
    if (validationError) {
      setNotice({ type: 'error', message: validationError });
      return;
    }

    setSubmitting(true);
    try {
      const finalBuilding =
        collegeBuilding === '__other__' ? customCollegeBuilding.trim() : collegeBuilding.trim();
      const finalFacility =
        facilityName === '__other__' ? customFacilityName.trim() : facilityName.trim();

      const result = await submitComplaintAtomic({
        ownerUid: user.uid,
        isAnonymous,
        studentName: isAnonymous ? '' : studentName,
        studentEmail: isAnonymous ? '' : studentEmail,
        category,
        priority,
        description: description.trim(),
        locationType,
        collegeBuilding: locationType === 'College' ? finalBuilding : null,
        department: locationType === 'College' ? department : null,
        collegeFloor: locationType === 'College' ? collegeFloor.trim() : null,
        collegeRoomNumber: locationType === 'College' ? collegeRoomNumber.trim() : null,
        hostelName: locationType === 'Hostel' ? hostelName : null,
        hostelBlock: locationType === 'Hostel' ? hostelBlock.trim() : null,
        hostelFloor: locationType === 'Hostel' ? hostelFloor.trim() : null,
        hostelRoomNumber: locationType === 'Hostel' ? hostelRoomNumber.trim() : null,
        facilityName: locationType === 'Other campus facility' ? finalFacility : null,
        specificLocation: locationType === 'Other campus facility' ? specificLocation.trim() : null,
        additionalLocationDetails:
          locationType === 'Other campus facility' ? additionalLocationDetails.trim() : null,
        assignedDepartment,
        aiSuggestedCategory: aiResult?.suggestedCategory ?? null,
        aiSuggestedPriority: aiResult?.suggestedPriority ?? null,
        aiSentiment: aiResult?.sentiment ?? null,
      });

      setSubmittedRecord({
        ...result,
        isAnonymous,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to submit complaint. Please check your connection and try again.';
      setNotice({ type: 'error', message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRecord) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-bold text-[#0F1E3D]">Complaint Submitted Successfully</h2>
        <p className="text-sm text-slate-600 mt-2">
          Your report has been recorded in Cloud Firestore and routed to{' '}
          <span className="font-semibold text-slate-900">{submittedRecord.assignedDepartment}</span>.
        </p>

        <div className="mt-6 p-5 rounded-xl bg-slate-50 border border-slate-200 text-left space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Complaint Tracking ID</span>
            <span className="font-mono text-lg font-bold text-[#6D28D9] tabular-nums">
              {submittedRecord.complaintId}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-slate-500">Exact Location</span>
            <span className="text-xs font-semibold text-slate-800 text-right">
              {submittedRecord.locationSummary}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-slate-500">Privacy Mode</span>
            <span className="text-xs font-semibold text-slate-800">
              {submittedRecord.isAnonymous
                ? 'Anonymous (Identity hidden publicly)'
                : 'Named submission'}
            </span>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            to={`/track?id=${submittedRecord.complaintId}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold transition-colors"
          >
            <SearchCheck className="w-4 h-4" />
            <span>Track {submittedRecord.complaintId} Live</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmittedRecord(null);
              setDescription('');
              setCollegeFloor('');
              setCollegeRoomNumber('');
              setHostelBlock('');
              setHostelFloor('');
              setHostelRoomNumber('');
              setSpecificLocation('');
              setAdditionalLocationDetails('');
              setAiResult(null);
              setNotice(null);
            }}
            className="px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
          >
            Submit Another Complaint
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#0F1E3D]">Submit a Campus Complaint</h2>
        <p className="text-sm text-slate-600 mt-1">
          Specify exact PSG iTech building, department, hostel block, and room numbers for rapid resolution.
        </p>
      </div>

      {!authLoading && !user && (
        <div className="bg-slate-100 border border-slate-200 rounded-xl p-5">
          <p className="text-sm font-semibold text-[#0F1E3D] mb-4">
            Sign in required to save and track your complaint
          </p>
          <AuthGatePanel
            compact
            heading="Quick Student Sign-In"
            subheading="Sign in once so you can track your complaint in My Complaints and submit feedback when resolved—even in anonymous mode."
          />
        </div>
      )}

      {notice && <ToastBanner notice={notice} onClose={() => setNotice(null)} />}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Student Identity & Anonymity */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-[#0F1E3D]">1. Student Details & Privacy</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Name and email are optional. Toggle anonymous mode to hide your identity from public tracking.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="w-4 h-4 accent-[#6D28D9] rounded"
              />
              <span className="text-xs font-semibold text-[#0F1E3D]">Submit Anonymously</span>
            </label>
          </div>

          {isAnonymous ? (
            <div className="px-4 py-3 rounded-lg bg-purple-50 border border-purple-200 text-xs text-purple-900">
              Anonymous mode is active. Your name and email are omitted from the complaint record and never displayed publicly. Your private account still retains tracking and feedback access inside My Complaints.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="student-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Student Name (Optional)
                </label>
                <input
                  id="student-name"
                  type="text"
                  maxLength={100}
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                />
              </div>
              <div>
                <label htmlFor="student-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Student Email (Optional)
                </label>
                <input
                  id="student-email"
                  type="email"
                  maxLength={150}
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  placeholder="rollno@psgitech.ac.in"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                />
              </div>
            </div>
          )}
        </section>

        {/* Section 2: Location Type & Building / Room Number System */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#0F1E3D]">
              2. Exact Campus Location & Room Number
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select whether the issue is inside an academic building, hostel, or another campus facility.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg">
            {LOCATION_TYPES.map((type) => {
              const active = locationType === type;
              const icon =
                type === 'College' ? (
                  <Building2 className="w-4 h-4" />
                ) : type === 'Hostel' ? (
                  <HomeIcon className="w-4 h-4" />
                ) : (
                  <MapPin className="w-4 h-4" />
                );
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setLocationType(type)}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-white text-[#0F1E3D] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {icon}
                  <span>{type}</span>
                </button>
              );
            })}
          </div>

          {locationType === 'College' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="college-building" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  College Building Name *
                </label>
                <select
                  id="college-building"
                  value={collegeBuilding}
                  onChange={(e) => setCollegeBuilding(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                >
                  {PSG_COLLEGE_BUILDINGS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  <option value="__other__">Other College Building...</option>
                </select>
                {collegeBuilding === '__other__' && (
                  <input
                    type="text"
                    maxLength={100}
                    value={customCollegeBuilding}
                    onChange={(e) => setCustomCollegeBuilding(e.target.value)}
                    placeholder="Enter building name"
                    className="mt-2 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                )}
              </div>

              <div>
                <label htmlFor="college-dept" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Department *
                </label>
                <select
                  id="college-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                >
                  {PSG_ACADEMIC_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="college-floor" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Floor Number *
                </label>
                <input
                  id="college-floor"
                  type="text"
                  maxLength={20}
                  value={collegeFloor}
                  onChange={(e) => setCollegeFloor(e.target.value)}
                  placeholder="e.g., Ground, 1, 2"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                  required
                />
              </div>

              <div>
                <label htmlFor="college-room" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Classroom / Lab / Room Number *
                </label>
                <input
                  id="college-room"
                  type="text"
                  maxLength={30}
                  value={collegeRoomNumber}
                  onChange={(e) => setCollegeRoomNumber(e.target.value)}
                  placeholder="e.g., 204, 001, A-204"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                  required
                />
              </div>
            </div>
          )}

          {locationType === 'Hostel' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="hostel-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Hostel Name *
                </label>
                <select
                  id="hostel-name"
                  value={hostelName}
                  onChange={(e) => setHostelName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                >
                  {PSG_HOSTELS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="hostel-block" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Hostel Block *
                </label>
                <input
                  id="hostel-block"
                  type="text"
                  maxLength={30}
                  value={hostelBlock}
                  onChange={(e) => setHostelBlock(e.target.value)}
                  placeholder="e.g., A, B, C"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                  required
                />
              </div>

              <div>
                <label htmlFor="hostel-floor" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Floor Number *
                </label>
                <input
                  id="hostel-floor"
                  type="text"
                  maxLength={20}
                  value={hostelFloor}
                  onChange={(e) => setHostelFloor(e.target.value)}
                  placeholder="e.g., 3"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                  required
                />
              </div>

              <div>
                <label htmlFor="hostel-room" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Hostel Room Number *
                </label>
                <input
                  id="hostel-room"
                  type="text"
                  maxLength={30}
                  value={hostelRoomNumber}
                  onChange={(e) => setHostelRoomNumber(e.target.value)}
                  placeholder="e.g., 306, 001"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                  required
                />
              </div>
            </div>
          )}

          {locationType === 'Other campus facility' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="facility-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Facility Name *
                </label>
                <select
                  id="facility-name"
                  value={facilityName}
                  onChange={(e) => setFacilityName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                >
                  {PSG_OTHER_FACILITIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                  <option value="__other__">Other Facility...</option>
                </select>
                {facilityName === '__other__' && (
                  <input
                    type="text"
                    maxLength={120}
                    value={customFacilityName}
                    onChange={(e) => setCustomFacilityName(e.target.value)}
                    placeholder="Enter facility name"
                    className="mt-2 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                )}
              </div>

              <div>
                <label htmlFor="specific-location" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Specific Location *
                </label>
                <input
                  id="specific-location"
                  type="text"
                  maxLength={150}
                  value={specificLocation}
                  onChange={(e) => setSpecificLocation(e.target.value)}
                  placeholder="e.g., Near North Counter / Bus Stop Bay 3"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="additional-loc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Additional Location Details (Optional)
                </label>
                <input
                  id="additional-loc"
                  type="text"
                  maxLength={300}
                  value={additionalLocationDetails}
                  onChange={(e) => setAdditionalLocationDetails(e.target.value)}
                  placeholder="Landmarks, equipment ID, or bus route number"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
                />
              </div>
            </div>
          )}
        </section>

        {/* Section 3: Complaint Details & AI Triage Assist */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0F1E3D]">
                3. Issue Details & Department Routing
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Describe the issue clearly. Suggested department updates automatically based on category.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAnalyzeWithAi}
              disabled={aiLoading || description.trim().length < 10}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-purple-200 bg-purple-50 text-[#6D28D9] text-xs font-semibold hover:bg-purple-100 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Suggest Category with AI</span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="complaint-desc" className="text-xs font-semibold text-slate-700">
                Complaint Description * (minimum {MIN_DESC} characters)
              </label>
              <span
                className={`text-xs font-mono tabular-nums ${
                  description.trim().length < MIN_DESC ? 'text-slate-500' : 'text-emerald-700'
                }`}
              >
                {description.length} / {MAX_DESC}
              </span>
            </div>
            <textarea
              id="complaint-desc"
              rows={4}
              maxLength={MAX_DESC}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the exact problem, when it started, and how it affects students..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
              required
            />
          </div>

          {aiResult && aiResult.configured && !aiResult.error && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs space-y-1">
                <p className="font-semibold text-[#0F1E3D]">
                  Gemini AI Recommendation: {aiResult.suggestedCategory} · {aiResult.suggestedPriority} Priority ·{' '}
                  {aiResult.suggestedDepartment}
                </p>
                {aiResult.summary && <p className="text-slate-600">{aiResult.summary}</p>}
              </div>
              <button
                type="button"
                onClick={applyAiSuggestions}
                className="px-3.5 py-2 rounded-lg bg-[#0F1E3D] text-white text-xs font-semibold hover:bg-[#162b56] whitespace-nowrap shrink-0"
              >
                Apply Suggestions
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="complaint-category" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Category *
              </label>
              <select
                id="complaint-category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as ComplaintCategory)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
              >
                {COMPLAINT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="complaint-priority" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Priority *
              </label>
              <select
                id="complaint-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-purple-600/20 focus:border-purple-600"
              >
                {COMPLAINT_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="assigned-dept" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Suggested Department
              </label>
              <input
                id="assigned-dept"
                type="text"
                readOnly
                value={assignedDepartment}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium"
              />
            </div>
          </div>
        </section>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Sequential tracking IDs (e.g., CV0001) are generated atomically by Cloud Firestore upon submission.
          </p>
          <button
            type="submit"
            disabled={submitting || !user}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-sm font-semibold transition-colors disabled:opacity-50 min-h-[44px]"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'Submitting to Firestore...' : 'Submit Complaint'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
