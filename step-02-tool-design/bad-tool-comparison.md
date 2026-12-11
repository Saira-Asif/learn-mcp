# Notes tool design comparison

The live server uses separate tools named `list_notes`, `get_note`, `create_note`, and `delete_note`. Their descriptions say when to use each one, their schemas require and constrain the needed inputs, and their results include structured data.

The intentionally poor example in `src/bad-tool.ts` exposes one tool named `manage`. It has no description, accepts optional unbounded strings, and returns only “Done.” It is not registered by the Worker.

The good tools are more likely to be selected correctly because their names and descriptions match the user's intent, while their schemas make the required arguments clear. Separate actions also leave less room for the model to confuse reading, creating, and deleting a note.
