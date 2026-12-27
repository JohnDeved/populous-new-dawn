#include "../original.h"

// 00478860
/* Put each Shaman at her side of the arena */

void place_arena_shamans(T_object *param_1)

{
  ushort *puVar1;
  char cVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  struct __attribute__((packed)) { ushort local_c; ushort local_a; T_position local_8; char tail[2]; } frame_c;

  iVar5 = 0x89d1c8;
  iVar6 = 0;
  if (game_state.tribe_count != 0) {
    do {
      cVar2 = is_tribe_out(iVar6);
      if (cVar2 == '\0') {
        if (*(int *)(iVar5 + 0x89d) == 0) {
          iVar3 = create_person_with_burst(7,iVar6,iVar5 + 0x911,0);
          *(int *)(iVar5 + 0x89d) = iVar3;
          if (iVar3 != 0) {
            *(undefined2 *)(iVar3 + 0x5d) = 0;
          }
        }
        if (*(int *)(iVar5 + 0x89d) != 0) {
          arena_fighter_place(param_1,0,(int)*(char *)(*(int *)(iVar5 + 0x89d) + 0x2f),&frame_c.local_c);
          frame_c.local_8.height = 0;
          frame_c.local_8.x = frame_c.local_c;
          frame_c.local_8.y = frame_c.local_a;
          move_object(*(T_object **)(iVar5 + 0x89d),&frame_c.local_8);
          iVar3 = *(int *)(iVar5 + 0x89d);
          iVar4 = calc_point_height(*(ushort *)(iVar3 + 0x3d),*(ushort *)(iVar3 + 0x3f));
          *(short *)(iVar3 + 0x41) = (short)iVar4;
          *(uint *)(iVar3 + 0x10) = *(uint *)(iVar3 + 0x10) & 0xfffffbff;
          iVar3 = *(int *)(iVar5 + 0x89d);
          *(undefined2 *)(iVar3 + 0x43) = 0;
          *(undefined2 *)(iVar3 + 0x47) = 0;
          *(undefined2 *)(iVar3 + 0x45) = 0;
          create_ghost_puff(*(T_object **)(iVar5 + 0x89d),'\0');
          puVar1 = (ushort *)(*(int *)(iVar5 + 0x89d) + 0x35);
          *puVar1 = *puVar1 & 0xffef;
        }
      }
      iVar6 = iVar6 + 1;
      iVar5 = iVar5 + 0xc65;
    } while (iVar6 < (int)(uint)game_state.tribe_count);
  }
  return;
}
