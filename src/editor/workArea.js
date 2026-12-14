// The space an editor's work gets. On a computer it fills the screen below the title bar and ribbon;
// on phones the frame already gives it all the room that is left.
export const workArea = (mobile, canEdit) =>
  mobile ? undefined : { height: `calc(100vh - ${canEdit ? 20.5 : 12.25}rem)`, minHeight: 420 };

export const workRow = "flex flex-col phone:min-h-0 phone:flex-1 lg:flex-row";
export const workMain = "min-w-0 w-full bg-white phone:min-h-0 phone:flex-1 lg:flex-1";
