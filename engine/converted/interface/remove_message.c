#include "../original.h"

// 00430fe0
/* Delete a T_message tab, remember it if it was an alert, and sort the rest */

void remove_message(char param_1)

{
  int iVar1;

  iVar1 = (int)param_1;
  (&DAT_00683b88)[(char)messages[iVar1].kind] = (&DAT_00683b88)[(char)messages[iVar1].kind] + -1;
  message_count = message_count + -1;
  if ((message_kinds[(char)messages[iVar1].kind].alert_sort != 0) &&
     ((messages[iVar1].flags & 0x10000) == 0)) {
    remember_closed_alert(messages + iVar1);
  }
  messages[iVar1].kind = 0;
  sort_messages();
  return;
}
