#include "../original.h"

// 004781d0
/* Start sinking the reincarnation stones of each living tribe that has them; delete all its ghosts
    */

byte lower_reincarnation_stones(T_object *object)

{
  int iVar1;
  char cVar2;
  int iVar3;
  int iVar4;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  iVar3 = 0x89d1c8;
  iVar4 = 0;
  if (game_state.tribe_count != 0) {
    do {
      cVar2 = is_tribe_out(iVar4);
      if (cVar2 == '\0') {
        if ((*(byte *)(iVar3 + 0x93f) & 1) == 0) {
          frame_8.local_8.x = 0;
          frame_8.local_8.y = 0;
          frame_8.local_8.height = 0;
          *(int *)creation_args_top = iVar4;
          *(undefined4 *)&creation_args_top->field_0x4 = 0;
          creation_args_top->unit_ptr = (T_object *)0x0;
          *(undefined4 *)&creation_args_top->field_0xc = 0;
          *(undefined4 *)&creation_args_top->field_0x10 = 0;
          creation_args_top = creation_args_top + 1;
          has_creation_args = 1;
          create_object(7,0x4d,(byte)iVar4,&frame_8.local_8);
          mark_reincarnation_site(iVar3 + 0x911,0xffffffff,0);
        }
        if (*(int *)(iVar3 + 0x9ed) != 0) {
          for (iVar1 = *(int *)(iVar3 + 0x881); iVar1 != 0; iVar1 = *(int *)(iVar1 + 8)) {
            if ((*(uint *)(iVar1 + 0x10) & 0x800) != 0) {
              delete_object(iVar1);
            }
          }
        }
      }
      iVar4 = iVar4 + 1;
      iVar3 = iVar3 + 0xc65;
    } while (iVar4 < (int)(uint)game_state.tribe_count);
  }
  return 1;
}
