#include "../original.h"

// 00516eb0
void set_network_alliances(void)

{
  byte *pbVar1;
  byte bVar2;
  int iVar3;
  int local_804;
  wchar16 local_800 [256];
  wchar16 local_600 [256];
  wchar16 local_400 [256];
  wchar16 local_200 [256];

  if ((session_flags & 8) != 0) {
    iVar3 = 0;
    do {
      local_804 = 0;
      bVar2 = (byte)iVar3;
      if (*(char *)((int)&DAT_008956b7 + iVar3) == '\x01') {
        pbVar1 = game_state.alliances + (char)bVar2;
        do {
          if (((session_flags & 8) != 0) && (1 < game_state.turn)) {
            printf_internal(local_400,DAT_0097303c,struct_g1_ARRAY_00894da6 + (char)bVar2,
                            struct_g1_ARRAY_00894da6 + (char)(byte)local_804);
            set_tribe_str(game_state.tribes + (char)bVar2,local_400);
          }
          *pbVar1 = *pbVar1 & ~('\x01' << ((byte)local_804 & 0x1f));
          local_804 = local_804 + 1;
        } while (local_804 < 4);
        if (((session_flags & 8) != 0) && (1 < game_state.turn)) {
          printf_internal(local_200,DAT_00973038,struct_g1_ARRAY_00894da6 + (char)bVar2,
                          struct_g1_ARRAY_00894da6 + (char)bVar2);
          set_tribe_str(game_state.tribes + (char)bVar2,local_200);
        }
        *pbVar1 = *pbVar1 | '\x01' << (bVar2 & 0x1f);
      }
      else {
        do {
          if (*(char *)((int)(uint8_t *)&DAT_008956b7 + local_804) == *(char *)((int)&DAT_008956b7 + iVar3)) {
            if (((session_flags & 8) != 0) && (1 < game_state.turn)) {
              printf_internal(local_800,DAT_00973038,struct_g1_ARRAY_00894da6 + (char)bVar2,
                              struct_g1_ARRAY_00894da6 + (char)(byte)local_804);
              set_tribe_str(game_state.tribes + (char)bVar2,local_800);
            }
            game_state.alliances[(char)bVar2] =
                 game_state.alliances[(char)bVar2] | '\x01' << ((byte)local_804 & 0x1f);
          }
          else {
            if (((session_flags & 8) != 0) && (1 < game_state.turn)) {
              printf_internal(local_600,DAT_0097303c,struct_g1_ARRAY_00894da6 + (char)bVar2,
                              struct_g1_ARRAY_00894da6 + (char)(byte)local_804);
              set_tribe_str(game_state.tribes + (char)bVar2,local_600);
            }
            game_state.alliances[(char)bVar2] =
                 game_state.alliances[(char)bVar2] & ~('\x01' << ((byte)local_804 & 0x1f));
          }
          local_804 = local_804 + 1;
        } while (local_804 < 4);
      }
      iVar3 = iVar3 + 1;
    } while (iVar3 < 4);
  }
  return;
}
