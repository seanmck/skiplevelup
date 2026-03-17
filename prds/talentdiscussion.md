# Talent Discussion Notes Capture

The Cloud Native PM leadership team holds a biannual talent discussion where we look at the state of the organization's talent. We should capture those notes as history items for the individuals as they contain key insights from managers that are worthwhile following up on in subsequent skip-level 1:1s.

## Fields

The talent discussion spreadsheet currently includes the following fields:

| Field | Explanation |
| ----- | ----------- |
| Employee Name | The employee's full name |
| Email	| The employee's email alias |
| Level | The employee's current level |
| LiL	| The employee's Length in Level |
| Manager | The employee's manager |
| Retention Risk (H/M/L) | The manager's assessment of the employee's current retention risk |
| Tops/Bottoms  (T/B/*)	| The manager's assessment of whether the employee represents top talent, bottom talent, or a special case. Blanks are also acceptable, representing the middle of the talent bell curve. |
| Promo Timeline (FY/Qtr) | The manager's current timeline for proposing the next promo |
| Do they have a good job? | The manager's assessment of whether the employee has a satisfying, impactful position that is well-suited to their skill set and career ambitions. |
| How are they connected to the rest of the team? (mentor/visibility/horizontal) | The manager's assessment of how well the employee is connected to the rest of the team, which typically correlates with engagement and retention. |
| Strengths	| Manager's assessment of the employee's strengths as they pertain to their current role  |
| Development Opportunities	| The manager's assessment of where the employee stands to continue growing |
| Circles of impact | Examples of how ICs are building on or enabling others |	
| The Process of Landing | Examples of how the employee is demonstrating the spirit of Landing over Launching |

## Bulk import

As this data is captured in an Excel spreadsheet in advance of the talent discussion, the app needs to have the ability to perform a bulk import from CSV. This can be reached from a new entry in the left nav labeled Talent Discussion, wherein the user will provide a month/year associated with when the talent discussion took place. Employee names should be mapped to existing people in the same. Level, lenght-in-level, and manager can all be ignored from the CSV as they may have changed since the data was entered there. Email can be added to the employee profile if it's not already there. All other fields should be captured in a "talent discussion checkpoint" object that can be viewed on the history page.

## Add/edit/remove individual talent discussion entries

In addition to bulk import, users should be able to add an individual talent discussion checkpoint from within the employee history page, as well as editing or deleting existing entries.