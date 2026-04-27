export const resume1Template = ({
  name = "John Doe", // firstname + lastname + middle
  jobTitle = "Senior Software Engineer", // jobTile
  location = "Dallas, Texas", // city + state + country + zip
  phone = "+1 (555) 123-4567", // mobilenumber code + num
  email = "john.doe@example.com", // email
  summary = "Nine years of experience as Java developer in analysis, design, and development of SPAs in various business domains.", // summary
  experiences = [], // experiences
  projects = [], // projects
  education = [], // education
}) => {
  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    if (isNaN(d)) return "";
    return d.toLocaleString("en-US", { month: "short", year: "numeric" });
  };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Resume - ${name}</title>
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined" rel="stylesheet" />
</head>

<body style="font-family: Arial, sans-serif; background: #fff; color: #333; margin: 40px auto; max-width: 680px; line-height: 1.4; font-size: 14px;">

<div class="header" style="margin-bottom: 25px; color: #222;">
  <div class="name" style="font-weight: 700; font-size: 22px;">${name}</div>

  ${
    phone || email
      ? `<div style="font-size: 13px; color: #555; margin-top: 6px;">
          ${phone ? phone : ""}
          ${phone && email ? " | " : ""}
          ${email ? email : ""}
        </div>`
      : ""
  }

  ${
    location
      ? `<div style="font-size: 13px; color: #555; margin-top: 4px;">
          ${location}
        </div>`
      : ""
  }

</div>

<hr style="border: none; border-top: 1px solid #e0e0e0; margin: 10px 0 20px;" />

${
  summary
    ? `
<div style="margin-bottom: 30px;">
  <h2 style="font-size: 15px; font-weight: 700; margin-bottom: 6px;">Professional Summary</h2>
  <p style="font-size: 13px; color: #444; margin-bottom: 20px; text-align: justify;">
    ${summary}
  </p>
</div>`
    : ""
}

<div style="margin-bottom: 30px;">
  <h2 style="font-size: 15px; font-weight: 700; margin-bottom: 12px;">Work Experience</h2>

  ${experiences
    .map(
      (exp) => `
    <div style="margin-bottom: 22px;">
      <div style="font-weight: 700; font-size: 14px;">
        ${
        [
          exp.jobTitle,
          exp.companyName,
          exp.employmentType,
          exp.location
        ]
          .filter(item => item && item.trim())
          .join(" | ")
  }

      </div>

      <div style="font-size: 12px; color: #888; margin-top: 2px;">
        ${exp.startDate ? formatDate(exp.startDate) : ""}
        ${exp.startDate && exp.endDate ? " – " : ""}
        ${exp.endDate ? formatDate(exp.endDate) : !exp.endDate && exp.startDate ? "" : ""}
      </div>

      ${
        Array.isArray(exp.keyResponsibilities) && exp.keyResponsibilities.length
          ? `<ul style="margin-top: 8px; padding-left: 20px;">
              ${exp.keyResponsibilities.map((r) => `<li>${r}</li>`).join("")}
            </ul>`
          : ""
      }

      ${
        Array.isArray(exp.skills) && exp.skills.length
          ? `<div style="margin-top: 6px; font-size: 13px;">
              <strong>Skills:</strong> ${exp.skills.join(" • ")}
            </div>`
          : ""
      }

    </div>
  `,
    )
    .join("")}

</div>



<div style="margin-bottom: 30px;">
  <h2 style="font-size: 15px; font-weight: 700; margin-bottom: 12px;">Education</h2>

  ${education
    .map(
      (edu) => `
    <div style="margin-bottom: 22px;">
      <div style="font-weight: 700;">
        ${edu.school || ""}
      </div>

      <div style="font-size: 13px; color: #555; margin-top: 2px;">
        ${edu.course || ""}
        ${edu.course && edu.fieldOfStudy ? " – " : ""}
        ${edu.fieldOfStudy || ""}
      </div>

      ${
        edu.startDate || edu.endDate
          ? `<div style="font-size: 12px; color: #888; margin-top: 2px;">
              ${edu.startDate ? formatDate(edu.startDate) : ""}
              ${edu.startDate && edu.endDate ? " – " : ""}
              ${edu.endDate ? formatDate(edu.endDate) : ""}
            </div>`
          : ""
      }

      ${
        edu.summary
          ? `<p style="font-size: 13px; margin-top: 6px;">
              ${edu.summary}
            </p>`
          : ""
      }

      ${
        Array.isArray(edu.skills) && edu.skills.length
          ? `<div style="margin-top: 6px; font-size: 13px;">
              <strong>Skills:</strong> ${edu.skills.join(" • ")}
            </div>`
          : ""
      }

    </div>
  `,
      )
      .join("")}

</div>
<div style="margin-bottom: 30px;">
  <h2 style="font-size: 15px; font-weight: 700; margin-bottom: 12px;">Projects</h2>

  ${projects
      .map(
        (proj) => `
    <div style="margin-bottom: 20px;">
      <div style="font-weight: 700;">
        ${proj.projectName || ""}
      </div>

      ${proj.startDate || proj.endDate
            ? `<div style="font-size: 12px; color: #888; margin-top: 2px;">
              ${proj.startDate ? formatDate(proj.startDate) : ""}
              ${proj.startDate && proj.endDate ? " – " : ""}
              ${proj.endDate ? formatDate(proj.endDate) : ""}
            </div>`
            : ""
          }

      ${proj.details
            ? `<p style="margin-top: 6px;">
              ${proj.details}
            </p>`
            : ""
          }

      ${Array.isArray(proj.skills) && proj.skills.length
            ? `<div style="margin-top: 6px; font-size: 13px;">
              <strong>Skills:</strong> ${proj.skills.join(" • ")}
            </div>`
            : ""
          }

    </div>
  `,
    )
    .join("")}

</div>

</body>
</html>`;
};
