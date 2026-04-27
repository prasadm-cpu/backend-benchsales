



export const extractCandidateSkills = (candidate) => {
              const skills = new Set();
              candidate.resume?.skills?.forEach((s) =>
                skills.add(s.toLowerCase()),
              );
              candidate.education?.forEach((edu) =>
                edu.skills?.forEach((s) => skills.add(s.toLowerCase())),
              );
              candidate.projects?.forEach((proj) =>
                proj.skills?.forEach((s) => skills.add(s.toLowerCase())),
              );
              return Array.from(skills);
            };




export const extractCandidateSkillsDetails = (
              candidate,
              candidateVersion,
            ) => {
              const educationSummary =
                candidate.education?.map((e) => e.summary || "").join(" ") ||
                "";

              const projectSummary =
                candidate.projects?.map((p) => p.details || "").join(" ") || "";

              const projectName =
                candidate.projects?.map((p) => p.projectName || "").join(" ") ||
                "";

              const experienceSummary =
                candidateVersion?.experiences
                  ?.map((e) => e.keyResponsibilities || "")
                  .join(" ") || "";
              const jobTitle =
                candidateVersion?.experiences
                  ?.map((e) => e.jobTitle || "")
                  .join(" ") || "";
              const experienceSkills =
                candidateVersion?.experiences?.flatMap((e) => e.skills || []) ||
                [];
              const versionSkills = candidateVersion?.skills || [];

              const summary = candidateVersion?.summary || "";

              return (
                experienceSummary +
                " " +
                educationSummary +
                " " +
                projectSummary +
                " " +
                projectName +
                " " +
                summary +
                " " +
                experienceSkills.join(" ") +
                " " +
                versionSkills.join(" ") +
                " " +
                jobTitle
              ).trim();
            }; 




        export const extractWordsFromText = (text = "") => {
              try {
                if (!text || typeof text !== "string") return [];

                // 1️ Remove HTML tags
                const cleanText = text.replace(/<[^>]*>/g, " ");

                // 2️ Replace commas, dots, special chars with space
                const normalized = cleanText
                  .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, " ")
                  .replace(/\s+/g, " ")
                  .toLowerCase()
                  .trim();

                // 3️ Split into words
                const words = normalized.split(" ").filter(Boolean);

                return [...new Set(words)]; // remove duplicates
              } catch (err) {
                console.log("Error extracting words:", err);
                return [];
              }
            }; 






// await loadSkills();
export  const scoreJobSkills = (
              candidateSkills = [],
              job = {},
              candidateWordSet = [],
            ) => {
              try {
                if (!Array.isArray(job?.skills) || !job.skills.length) {
                  return { score: 0, matchedSkills: [] };
                }

                // 1️ Normalize candidate.skills
                const normalizedCandidateSkills = Array.isArray(candidateSkills)
                  ? candidateSkills
                      .map((s) =>
                        String(s || "")
                          .toLowerCase()
                          .trim(),
                      )
                      .filter(Boolean)
                  : [];

                // 2️ Normalize candidateWordSet (already words, but ensure safety)
                const normalizedCandidateWords = Array.isArray(candidateWordSet)
                  ? candidateWordSet
                      .map((w) =>
                        String(w || "")
                          .toLowerCase()
                          .trim(),
                      )
                      .filter(Boolean)
                  : [];

                // 3️ Merge both into ONE unique Set (avoid duplicates)
                const candidateSet = new Set([
                  ...normalizedCandidateSkills,
                  ...normalizedCandidateWords,
                ]);

                // if (!candidateSet.size) return 0;
                if (!candidateSet.size) {
                  return { score: 0, matchedSkills: [] };
                }

                // 4️ Normalize job skills
                const jobSkills = job.skills
                  .map((s) =>
                    String(s || "")
                      .toLowerCase()
                      .trim(),
                  )
                  .filter(Boolean);

                if (!jobSkills.length) {
                  return { score: 0, matchedSkills: [] };
                }
                let matchedCount = 0;
                let matchedSkills = [];

                // console.log("Candidate Set:", { jobSkills, candidateSet });
                jobSkills.forEach((jobSkill) => {
                  // A) Exact full match
                  if (candidateSet.has(jobSkill)) {
                    matchedCount++;
                    matchedSkills.push(jobSkill);
                    return;
                  }

                  // B) Multi-word match support
                  const jobSkillWords = jobSkill.split(" ").filter(Boolean);

                  const allWordsMatch = jobSkillWords.every((word) =>
                    candidateSet.has(word),
                  );

                  if (allWordsMatch) {
                    matchedCount++;
                    matchedSkills.push(jobSkill);
                  }
                });
                // console.log(
                //   "score",
                //   Math.round((matchedCount / jobSkills.length) * 100),
                //   { matchedSkills },
                // );
                // return Math.round((matchedCount / jobSkills.length) * 100);
                return {
                  score: Math.round((matchedCount / jobSkills.length) * 100),
                  matchedSkills,
                };
              } catch (err) {
                console.log("Scoring error:", err);
                return 0;
              }
            };





// const extractSpecificSectionSkills= (section, skillSection)=>{
//  await CandidateModel.updateOne(
//               { _id: candidateVersion._id },
//               {
//                 $addToSet: {
//                   skills: { $each: Array.from(globalMatchedSkills) },
//                 },
//               },
//             );


// }