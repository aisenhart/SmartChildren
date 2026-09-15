export const sampleChildren = [
  {
    childId: "1",
    firstName: "Leo",
    lastName: "Rivera",
    dob: "2022-04-15",
    
    primaryCaretakerUsername: "jrivera44",
    primaryCaretakerName: "Jordan Rivera",
    
    otherCaretakers: [
      {
        firstName: "Maria",
        lastName: "Rivera",
        relationship: "Grandmother",
        phone: "469-555-0199"
      }
    ],

    status: "Active", 

    attendanceRecords: [
      {
        id: "att-001",
        date: "2026-09-14",
        dropOffTime: "08:15 AM",
        droppedOffBy: "Jordan Rivera",
        pickUpTime: "05:30 PM",
        pickedUpBy: "Maria Rivera"
      }
    ],
  }
];