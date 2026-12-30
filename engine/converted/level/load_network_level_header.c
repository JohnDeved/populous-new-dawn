#include "../original.h"

// 004854c0
/* Load the level header for a network game; every tribe gets the header profile and an empty script
    */

void load_network_level_header(undefined4 param_1)

{
  int iVar1;
  uint *puVar2;
  uint *puVar3;
  T_script_field **ppsVar4;
  T_level_header *plVar5;
  byte *pbVar6;
  uint *puVar7;
  int local_228;
  struct __attribute__((packed)) { undefined1 local_224[4]; undefined1 local_220[272]; char local_110[272]; } frame_224;

  plVar5 = &level_header;
  for (iVar1 = 0x9a; iVar1 != 0; iVar1 = iVar1 + -1) {
    (plVar5->profile).spells = 0;
    plVar5 = (T_level_header *)&(plVar5->profile).buildings;
  }
  get_global_file_path(frame_224.local_220,s_LEVELS_0059cd2c,0);
  _sprintf(frame_224.local_110,s__s__s_03d__s_00599838,frame_224.local_220,s_LEVL2_00599848,param_1,&DAT_00599830);
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,frame_224.local_110);
  iVar1 = read_file_to_mem(global_string_buffer,&level_header,0xfffffff,frame_224.local_224);
  if (iVar1 != 0) {
    memcpy_1(frame_224.local_220,s_LEVELS_0059cd2c,0);
    _sprintf(frame_224.local_110,s__s__s_03d__s_00599838,frame_224.local_220,s_LEVL2_00599848,param_1,&DAT_00599830);
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,frame_224.local_110);
    iVar1 = read_file_to_mem(global_string_buffer,&level_header,0xfffffff,frame_224.local_224);
    if (iVar1 != 0) {
      exit_program(0x1a);
    }
  }
  pbVar6 = level_header.profile.spell_stock;
  for (iVar1 = 8; iVar1 != 0; iVar1 = iVar1 + -1) {
    pbVar6[0] = 0;
    pbVar6[1] = 0;
    pbVar6[2] = 0;
    pbVar6[3] = 0;
    pbVar6 = pbVar6 + 4;
  }
  local_228 = 0;
  puVar2 = (uint *)&computer_files[0].field_0x50;
  ppsVar4 = &game_state.scripts[0].field_base;
  do {
    plVar5 = &level_header;
    puVar7 = puVar2;
    for (iVar1 = 0xe; iVar1 != 0; iVar1 = iVar1 + -1) {
      *puVar7 = (plVar5->profile).spells;
      plVar5 = (T_level_header *)&(plVar5->profile).buildings;
      puVar7 = puVar7 + 1;
    }
    puVar3 = puVar2 + 0x24;
    clear_level_script(local_228);
    puVar2[0xe] = 0;
    puVar7 = puVar2 + -0x14;
    for (iVar1 = 0xc; iVar1 != 0; iVar1 = iVar1 + -1) {
      *puVar7 = 0;
      puVar7 = puVar7 + 1;
    }
    puVar2[0xf] = 0;
    local_228 = local_228 + 1;
    *ppsVar4 = (T_script_field *)(ppsVar4 + -0x440);
    puVar2 = puVar3;
    ppsVar4 = ppsVar4 + 0xc42;
  } while (puVar3 < (uint *)((int)&DAT_0089bba7 + 2));
  return;
}
