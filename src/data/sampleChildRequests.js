export const sampleChildRequests = [
  {
    requestId: "1",
    firstName: "Cole",
    lastName: "Smith",
    dateOfBirth: "06-09-2021",
    requestDate: "09-10-2026",
    requestCreatedBy: {
      firstName: "Taylor",
      lastName: "Smith",
      email: "taylor.smith@example.com",
      phone: "214-555-0110",
      mailingAddress: "789 Cedar Street, Dallas, TX 75201",
    },
    primaryCaretaker: {
      firstName: "Taylor",
      lastName: "Smith",
      email: "taylor.smith@example.com",
      phone: "214-555-0110",
      mailingAddress: "789 Cedar Street, Dallas, TX 75201",
    },
    additionalCaretakers: [
      {
        firstName: "Morgan",
        lastName: "Lee",
        email: "morgan.lee@example.com",
        phone: "214-555-0111",
        mailingAddress: "45 Oak Avenue, Dallas, TX 75201",
      },
      {
        firstName: "Casey",
        lastName: "Patel",
        email: "casey.patel@example.com",
        phone: "214-555-0112",
        mailingAddress: "12 Pine Road, Dallas, TX 75201",
      },
    ],
    type: "New",
    status: "Pending"
  },
  {
    requestId: "2",
    firstName: "Billy",
    lastName: "Patton",
    dateOfBirth: "10-19-2022",
    requestDate: "09-07-2026",
    requestCreatedBy: {
      firstName: "Lily",
      lastName: "Patton",
      email: "lily.patton@example.com",
      phone: "214-332-3477",
      mailingAddress: "765 Oak Drive, Dallas, TX 75201",
    },
    primaryCaretaker: {
      firstName: "Lily",
      lastName: "Patton",
      email: "lily.patton@example.com",
      phone: "214-332-3477",
      mailingAddress: "765 Oak Drive, Dallas, TX 75201",
    },
    additionalCaretakers: [],
    type: "New",
    status: "Pending"
  },
  {
    requestId: "3",
    firstName: "Natalie",
    lastName: "Reyes",
    dateOfBirth: "02-02-2023",
    requestDate: "09-03-2026",
    requestCreatedBy: {
      firstName: "Aubrey",
        lastName: "Vasquez",
        email: "aubrey.vasquez@example.com",
        phone: "214-333-0344",
        mailingAddress: "465 Oak Avenue, Dallas, TX 75201",
    },
    primaryCaretaker: {
      firstName: "Jimena",
      lastName: "Reyes",
      email: "jimena.reyes@example.com",
      phone: "267-973-2087",
      mailingAddress: "647 Street, Dallas, TX 75201",
    },
    additionalCaretakers: [
      {
        firstName: "Aubrey",
        lastName: "Vasquez",
        email: "aubrey.vasquez@example.com",
        phone: "214-333-0344",
        mailingAddress: "465 Oak Avenue, Dallas, TX 75201",
      }
    ],
    type: "Remove",
    status: "Pending"
  },
  {
    requestId: "4",
    firstName: "Sammy",
    lastName: "Rick",
    dateOfBirth: "05-22-2022",
    requestDate: "09-01-2026",
    requestCreatedBy: {
      firstName: "Leslie",
        lastName: "Rick",
        email: "leslie.rick@example.com",
        phone: "234-323-1234",
        mailingAddress: "123 S Street, Dallas, TX 75201",
    },
    primaryCaretaker: {
      firstName: "Leslie",
        lastName: "Rick",
        email: "leslie.rick@example.com",
        phone: "234-323-1234",
        mailingAddress: "123 S Street, Dallas, TX 75201",
    },
    additionalCaretakers: [
      {
        firstName: "Yzma",
        lastName: "Hubert",
        email: "yzma.hubert@example.com",
        phone: "213-235-0634",
        mailingAddress: "988 West U, Dallas, TX 75201",
      }
    ],
    type: "Remove",
    status: "Pending"
  }
  
];