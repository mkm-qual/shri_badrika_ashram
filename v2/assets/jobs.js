// Open roles, shared by the Career list (career.html) and the role page (career-role.html).
// Content from "Job Opening.pdf" (December 2026). Replace this list with the ATS feed when it is connected, keeping the
// same fields.
// Note: the COO role needs 12-15 years of experience (the PDF said 5-6; corrected on request).
const SBA_PLACE = 'Sri Badrika Ashram, Himachal Pradesh';
window.SBA_JOBS = [
  {
    id: 'guest-relationship-manager', dept: 'Front Office', title: 'Guest Relationship Manager',
    place: SBA_PLACE, mode: 'On-site', type: 'Full time',
    summary: 'First point of contact; ensure every guest has a smooth, respectful, peaceful experience from arrival to departure.',
    about: ['First point of contact; ensure every guest has a smooth, respectful, peaceful experience from arrival to departure.'],
    sections: [
      { title: 'Responsibilities', items: [
        'Lead, supervise, train and schedule the Front Office team.',
        'Ensure professional guest service, handle enquiries and complaints, communicate Ashram guidelines, address feedback and maintain booking and occupancy records.',
        'Oversee reservations, pre-arrival communication, registration, check-in/check-out and room allocation.',
        'Coordinate with all departments to ensure seamless guest services.',
        'Coordinate VIP visits and guests’ medical and accessibility requirements.',
      ] },
      { title: 'Qualifications & experience', items: [
        'Graduate; Hotel Management/Hospitality preferred.',
        '5–7 years of Front Office or Guest Relations experience.',
        'Fluent in Hindi and English.',
        'Proficient in MS Office, Google Workspace, and booking software.',
      ] },
      { title: 'Key competencies', items: [
        'Patience, humility, good communication, decision-making skills, and a helpful attitude.',
        'Comfortable working in a remote mountain location with flexible hours.',
      ] },
    ],
  },
  {
    id: 'hr-manager', dept: 'HR / Administration', title: 'HR Manager',
    place: SBA_PLACE, mode: 'On-site', type: 'Full time',
    summary: 'Establish and manage a fair, organised and compliant HR system across all Ashram departments.',
    about: ['Establish and manage a fair, organised and compliant HR system across all Ashram departments.'],
    sections: [
      { title: 'Responsibilities', items: [
        'Manage hiring, interviews, background verification, staff induction and documentation.',
        'Oversee attendance, leave, duty schedules and payroll coordination with Finance.',
        'Implement HR policies, staff handbook, KRAs and ensure compliance with labour laws, EPF, ESI, minimum wages and gratuity.',
        'Conduct appraisals and organise staff skill, safety and leadership training.',
        'Oversee staff accommodation, meals, health, grievances and disciplinary matters.',
        'Manage the Internal Committee and ensure a safe working environment.',
        'Handle resignations, final settlements and exit interviews.',
        'Maintain organised and confidential employee records using HRMS/Excel.',
      ] },
      { title: 'Qualifications & experience', items: [
        'MBA/PGDM (HR) or MSW (HR/Labour Welfare).',
        '5–6 years HR experience, incl. at least 2 years managerial; hospitality, institution or NGO preferred.',
        'Sound knowledge of labour laws and statutory compliance.',
        'Excel/HRMS proficiency; good Hindi and English communication.',
      ] },
      { title: 'Key competencies', items: [
        'Fairness, integrity and the ability to maintain confidentiality.',
        'Sensitive communicator at every level, from local staff to department heads.',
        'Advantage: knowledge of Pahari dialect and Himachal Pradesh labour regulations.',
      ] },
    ],
  },
  {
    id: 'head-chef', dept: 'Kitchen & Dining', title: 'Head Chef',
    place: SBA_PLACE, mode: 'On-site', type: 'Full time',
    summary: 'Lead the Ashram’s Main Kitchen, Employee Cafeteria and Coffee Shop, ensuring fresh, nutritious, high-quality sattvic food is prepared and served on time.',
    about: ['Lead the Ashram’s Main Kitchen, Employee Cafeteria and Coffee Shop, ensuring fresh, nutritious, high-quality sattvic food is prepared and served on time. Oversee kitchen operations, staff, hygiene and coordination with other departments.'],
    sections: [
      { title: 'Responsibilities', items: [
        'Lead each kitchen team; manage staff, duty rosters, training and daily operations.',
        'Plan nutritious sattvic menus, oversee daily meal preparation and manage café menus, presentation and service standards.',
        'Ensure cleanliness, food safety, pest control and FSSAI compliance.',
        'Manage food costs, procurement, stock, quality checks and wastage.',
        'Arrange meals for guests with medical conditions and dietary restrictions.',
      ] },
      { title: 'Qualifications & experience', items: [
        'Diploma/degree in Hotel Management or Culinary Arts.',
        '7–8 years of kitchen experience, including 4 years in a senior chef role.',
        'Experience in large-scale vegetarian cooking.',
        'Knowledge of Indian regional cuisine; café/bakery experience preferred.',
      ] },
      { title: 'Key competencies', items: [
        'Devotional attitude towards cooking and spirit of seva.',
        'High standards of personal hygiene and discipline.',
        'Calm leadership under pressure, especially during large events.',
      ] },
    ],
  },
  {
    id: 'coo', dept: 'Administration', title: 'Chief Operating Officer (COO)',
    place: SBA_PLACE, mode: 'On-site', type: 'Full time',
    summary: 'Lead the Ashram’s overall operations and department heads, ensuring smooth, efficient, and coordinated functioning in alignment with the values of Seva and humility.',
    about: ['Lead the Ashram’s overall operations and department heads, ensuring smooth, efficient, and coordinated functioning in alignment with the values of Seva and humility.'],
    sections: [
      { title: 'Responsibilities', items: [
        'Oversee all Ashram departments and daily operations through department heads, including Maintenance, Housekeeping, Kitchen, Front Office, Gardening, and Security.',
        'Prepare annual plans, manage budgets and monitor expenditure with Finance & Accounts. Define departmental responsibilities, establish SOPs and KPIs, and monitor performance.',
        'Ensure smooth planning and execution of events, retreats and VIP visits.',
        'Coordinate with HR on staffing, training, performance and employee welfare; guide department heads.',
        'Ensure legal, statutory, licensing, fire and workplace safety compliance.',
        'Provide regular operational and performance updates to the coordinator.',
        'Promote a disciplined, respectful and service-oriented culture, resolving conflicts with fairness and patience.',
      ] },
      { title: 'Qualifications & experience', items: [
        'Graduate; MBA or degree in Hotel Management/Operations preferred.',
        '12–15 years of experience, including 5 years in senior leadership.',
        'Experience managing large campuses such as hotels, resorts, ashrams or institutions.',
        'Knowledge of budgeting, project management, compliance and multi-department operations.',
        'Fluent in Hindi and English.',
      ] },
      { title: 'Professional competencies', items: [
        'Respect for Sanatan traditions and Ashram values.',
        'Integrity, humility, fairness and leadership by example.',
        'Strong strategic, operational and problem-solving skills.',
      ] },
    ],
  },
  {
    id: 'head-electrical-maintenance', dept: 'Maintenance', title: 'Head of Electrical & Maintenance Operations',
    place: SBA_PLACE, mode: 'On-site', type: 'Full time',
    summary: 'Lead the Maintenance team and ensure safe, reliable operation of electrical systems, utilities and campus infrastructure through preventive maintenance and timely repairs.',
    about: ['Lead the Maintenance team and ensure safe, reliable operation of electrical systems, utilities and campus infrastructure through preventive maintenance and timely repairs.'],
    sections: [
      { title: 'Responsibilities', items: [
        'Supervise maintenance staff, manage duty rosters, work allocation and training.',
        'Maintain power systems, DG sets, UPS, solar installations, water supply, pumps and plumbing.',
        'Ensure safety compliance and respond promptly to breakdowns and emergencies.',
        'Manage contractors, AMC services, spare parts, inventory and maintenance budgets.',
        'Oversee equipment servicing, energy efficiency and infrastructure projects.',
      ] },
      { title: 'Qualifications & experience', items: [
        'Diploma/B.Tech/B.E. in Electrical Engineering.',
        '5–7 years in maintenance operations, including supervisory experience in large facilities.',
        'Proficiency in DG sets, LT panels, UPS, inverters, pumps and solar systems; Electrical Supervisor Licence preferred.',
        'Basic computer skills for records and reporting.',
      ] },
      { title: 'Professional competencies', items: [
        'Strong technical, safety and problem-solving skills.',
        'Reliable and available for emergency requirements.',
      ] },
    ],
  },
];
