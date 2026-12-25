#include "../original.h"

// 0047ac30
/* Empty the staged order packets */

void clear_staged_packets(void)

{
  int iVar1;
  T_order_packet *poVar2;

  if ((session_flags & 0x100) == 0) {
    poVar2 = temp_tribe_command_buffer;
    for (iVar1 = 0xf; iVar1 != 0; iVar1 = iVar1 + -1) {
      poVar2->turn = 0;
      poVar2 = (T_order_packet *)&poVar2->arg1;
    }
    return;
  }
  session_flags = session_flags & 0xfffffeff;
  return;
}
