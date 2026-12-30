#include "../original.h"

// 004780e0
/* Every 4th turn send the next group of each tribe to its place */

undefined1 send_armies_to_places(int param_1)

{
  byte bVar1;
  T_object *object;
  bool bVar2;
  char cVar3;
  int iVar4;
  int iVar5;
  undefined1 local_9;
  int local_8;

  local_9 = 0;
  if (((byte)game_state.turn & 3) == 0) {
    local_8 = 0;
    local_9 = 1;
    if (game_state.tribe_count != 0) {
      iVar5 = 0x89d1c8;
      do {
        cVar3 = is_tribe_out(local_8);
        if ((cVar3 == '\0') && ((*(byte *)(iVar5 + 0x93e) & 1) == 0)) {
          iVar4 = 0;
          object = *(T_object **)(iVar5 + 0x881);
          local_9 = 0;
          bVar1 = *(byte *)(local_8 + 0x7c + param_1);
          bVar2 = false;
          while ((object != (T_object *)0x0 && (iVar4 < (int)(uint)bVar1))) {
            if (object->state != 0x27) {
              bVar2 = true;
              iVar4 = iVar4 + 1;
              if ((object->flags2 & 0x100000) == 0) {
                object->field_0x7d = object->state;
                empty_unit_function(object);
                object->state = 0x27;
                init_object_state(object);
              }
            }
            object = object->next_in_list;
          }
          if (!bVar2) {
            *(uint *)(iVar5 + 0x93d) = *(uint *)(iVar5 + 0x93d) | 0x100;
          }
        }
        iVar5 = iVar5 + 0xc65;
        local_8 = local_8 + 1;
      } while (local_8 < (int)(uint)game_state.tribe_count);
    }
  }
  return local_9;
}
