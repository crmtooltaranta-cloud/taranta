/* Every feature the administrator can give to a company or an employee. */
(function () {
  var list = function (s) { return s.split(',').map(function (x) { return x.split(':'); }); };
  var crm = list('alerts:Alerts & Messages,terms:Fee Terms,invoiceflow:Invoicing & Payments,targetflow:Target Tracker & Bonus,bddash:BD Dashboard,clients:Client Management,pipeline:BD Pipeline,interactions:Interaction Tracker,followups:Follow-up Manager,targets:Targets & Incentives,agreements:Agreements,mgmt:Management Dashboard,invoicegen:Invoice Generator,payments:Payment Follow-up,costs:Cost Calculator,pnl:Profit & Loss,bonus:Bonus Calculator');
  var ats = list('mywork:My Work & Team,wfalerts:Alerts & Messages,jobflow:Assignments & Job Posts,candflow:Candidate Pipeline,intflow:Interviews & Documents,import:Import Candidates,jobs:Job Management,cvs:CV Library,parsing:AI CV Parsing,matching:AI Candidate Matching,screening:Screening & Approval,consent:Consent & Documents');
  var companyHr = list('payrun:Payroll from Attendance,mybonus:Targets & Earned Bonus,attendance:Attendance Management,leave:Leave Management,holidays:Holiday Calendar,policies:Policy Library,salary:Salary Calculator,payroll:Payroll Approval,performance:Employee Performance');
  var employeeHr = list('attendance:Attendance & Punch In/Out,regularisation:Leave & Regularisation,payroll:Payroll & Payslips,performance:Performance,expenses:Expenses,learning:Learning,announcements:Announcements,helpdesk:Helpdesk,assets:Assets,myprofile:Complete profile,t.mybonus:Targets & Bonus,t.policies:Policy Library,t.salary:Salary Calculator');
  window.TarantaFeatures = {
    names: { hrms: 'HRMS', crm: 'CRM', ats: 'ATS + AI' },
    catalog: function (type) { return { hrms: type === 'client' ? companyHr : employeeHr, crm: crm, ats: ats }; },
    // no saved list means everything inside the login's modules
    has: function (user, module, id) {
      if (user.type === 'admin') return true;
      return user.modules.indexOf(module) > -1 && (!user.features || user.features.indexOf(module + ':' + id) > -1);
    }
  };
})();