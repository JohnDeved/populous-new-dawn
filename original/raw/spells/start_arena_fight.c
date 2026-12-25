#include "../original.h"

// 00478500
/* Give every fighter the attack order for the arena */

void start_arena_fight(T_object *object)

{
  T_person *person;
  bool bVar1;
  char cVar2;
  uint uVar3;
  uint *puVar4;
  int iVar5;
  int iVar6;
  ushort local_16;
  ushort local_14;
  undefined1 local_12;
  undefined1 local_11;
  uint local_10 [4];

  bVar1 = false;
  puVar4 = local_10;
  do {
    if (bVar1) {
      return;
    }
    uVar3 = allocate_person_order();
    *puVar4 = uVar3 & 0xffff;
    if ((uVar3 & 0xffff) == 0) {
      bVar1 = true;
    }
    puVar4 = puVar4 + 1;
  } while (puVar4 < &stack0x00000000);
  if (!bVar1) {
    puVar4 = local_10;
    local_16 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    local_12 = 0xe;
    local_14 = local_16;
    local_11 = 0xe;
    do {
      uVar3 = *puVar4;
      puVar4 = puVar4 + 1;
      fill_order((short)uVar3,0xb,(uint *)&local_14,0);
    } while (puVar4 < &stack0x00000000);
    iVar6 = 0;
    iVar5 = 0x89d1c8;
    if (game_state.tribe_count != 0) {
      do {
        cVar2 = is_tribe_out(iVar6);
        if (cVar2 == '\0') {
          for (person = *(T_person **)(iVar5 + 0x881); person != (T_person *)0x0;
              person = (T_person *)person->next_in_list) {
            if (person->model != 7) {
              uVar3 = local_10[iVar6];
              person->flags2 = person->flags2 | 0x10;
              attach_person_order(person,(ushort)uVar3,'\0');
            }
          }
          play_sound(*(undefined4 *)(iVar5 + 0x881),0x30,0);
        }
        iVar6 = iVar6 + 1;
        iVar5 = iVar5 + 0xc65;
      } while (iVar6 < (int)(uint)game_state.tribe_count);
    }
  }
  return;
}
