#include "../original.h"

// 00431970
/* Copy the message tabs into the state */

void save_messages(void)

{
  int i;
  T_message *from;
  byte *to;

  for (i = 0; i < 0x20; i = i + 1) {
    from = messages + i;
    to = game_state.saved_messages[i];
    if (from->kind != 0) {
      *(uint *)to = from->flags;
      *(int *)(to + 4) = from->age;
      *(short *)(to + 8) = from->life;
      *(short *)(to + 10) = from->text;
      *(ushort *)(to + 0xc) = from->target_cell;
      *(ushort *)(to + 0xe) = from->target_angle;
      *(ushort *)(to + 0x10) = from->return_cell;
      *(ushort *)(to + 0x12) = from->return_angle;
      to[0x14] = from->spell;
      to[0x15] = from->tribe;
      to[0x16] = from->kind;
    }
  }
}
