#include "../original.h"

// 0042a140
/* Build the landscape file names for a bank; bank 0 if its palette file is missing */

void set_landscape_file_names(char param_1)

{
  char cVar1;
  int iVar2;
  uint uVar3;
  uint uVar4;
  char cVar5;
  uint *puVar6;
  char *pcVar7;
  T_sprite_container *psVar8;
  char **ppcVar9;
  uint *puVar10;
  char *pcVar11;
  struct __attribute__((packed)) { undefined4 local_24; char local_20[10]; char local_16; char tail[21]; } frame_24;

  uVar3 = 0xffffffff;
  pcVar7 = s_data_sky0_0_dat_0059c898;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  psVar8 = &sky_0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)psVar8->path = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    psVar8 = (T_sprite_container *)(psVar8->path + 4);
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    psVar8->path[0] = *pcVar7;
    pcVar7 = pcVar7 + 1;
    psVar8 = (T_sprite_container *)(psVar8->path + 1);
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_d3d_DSky0_01_png_0059c880;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  puVar6 = (uint *)(pcVar11 + -uVar3);
  puVar10 = &dsky_filename_template_x1;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *puVar10 = *puVar6;
    puVar6 = puVar6 + 1;
    puVar10 = puVar10 + 1;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *(char *)puVar10 = (char)*puVar6;
    puVar6 = (uint *)((int)puVar6 + 1);
    puVar10 = (uint *)((int)puVar10 + 1);
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_d3d_Dsky0_02_png_0059c868;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  ppcVar9 = &texture_storage_dsky_2x.sprite_file_name;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *ppcVar9 = *(char **)pcVar7;
    pcVar7 = pcVar7 + 4;
    ppcVar9 = ppcVar9 + 1;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *(char *)ppcVar9 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    ppcVar9 = (char **)((int)ppcVar9 + 1);
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_d3d_Dsky0_0b_png_0059c850;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  puVar6 = (uint *)(pcVar11 + -uVar3);
  puVar10 = &dsky_filename_template_xb;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *puVar10 = *puVar6;
    puVar6 = puVar6 + 1;
    puVar10 = puVar10 + 1;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *(char *)puVar10 = (char)*puVar6;
    puVar6 = (uint *)((int)puVar6 + 1);
    puVar10 = (uint *)((int)puVar10 + 1);
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_pal0_0_dat_0059c840;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&pal0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_fade0_0_dat_0059c82c;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&fade0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_ghost0_0_dat_0059c818;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&ghost0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_bl320_0_dat_0059c804;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&bl320_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_anibl0_0_dat_0059c7f0;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&anibl0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_baclr0_0_dat_0059c7dc;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&baclr0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_bsclr0_0_dat_0059c7c8;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&bsclr0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_bigf0_0_dat_0059c7b4;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&bigf0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_cliff0_0_dat_0059c7a0;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&cliff0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_disp0_0_dat_0059c78c;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&disp0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  uVar3 = 0xffffffff;
  pcVar7 = s_data_al0_0_dat_0059c77c;
  do {
    pcVar11 = pcVar7;
    if (uVar3 == 0) break;
    uVar3 = uVar3 - 1;
    pcVar11 = pcVar7 + 1;
    cVar5 = *pcVar7;
    pcVar7 = pcVar11;
  } while (cVar5 != '\0');
  uVar3 = ~uVar3;
  pcVar7 = pcVar11 + -uVar3;
  pcVar11 = (char *)&al0_filename_template;
  for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
    *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
    pcVar7 = pcVar7 + 4;
    pcVar11 = pcVar11 + 4;
  }
  for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
    *pcVar11 = *pcVar7;
    pcVar7 = pcVar7 + 1;
    pcVar11 = pcVar11 + 1;
  }
  if (param_1 != '\0') {
    if (param_1 < '\n') {
      cVar5 = param_1 + '0';
    }
    else {
      cVar5 = param_1 + 'W';
    }
    uVar3 = 0xffffffff;
    pcVar7 = s_data_pal0_0_dat_0059c840;
    do {
      pcVar11 = pcVar7;
      if (uVar3 == 0) break;
      uVar3 = uVar3 - 1;
      pcVar11 = pcVar7 + 1;
      cVar1 = *pcVar7;
      pcVar7 = pcVar11;
    } while (cVar1 != '\0');
    uVar3 = ~uVar3;
    pcVar7 = pcVar11 + -uVar3;
    pcVar11 = frame_24.local_20;
    for (uVar4 = uVar3 >> 2; uVar4 != 0; uVar4 = uVar4 - 1) {
      *(undefined4 *)pcVar11 = *(undefined4 *)pcVar7;
      pcVar7 = pcVar7 + 4;
      pcVar11 = pcVar11 + 4;
    }
    for (uVar3 = uVar3 & 3; uVar3 != 0; uVar3 = uVar3 - 1) {
      *pcVar11 = *pcVar7;
      pcVar7 = pcVar7 + 1;
      pcVar11 = pcVar11 + 1;
    }
    frame_24.local_16 = cVar5;
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,frame_24.local_20);
    iVar2 = open_file(&frame_24.local_24,global_string_buffer,0x80000001);
    if (iVar2 == 0) {
      close_handle(frame_24.local_24);
      sky_0_filename_template.path[10] = cVar5;
      DAT_0089271d = cVar5;
      DAT_0089273e = cVar5;
      DAT_0089275f = cVar5;
      DAT_0089279e = cVar5;
      DAT_0089281f = cVar5;
      DAT_0089283f = cVar5;
      DAT_0089285e = cVar5;
      DAT_0089287f = cVar5;
      DAT_0089289e = cVar5;
      DAT_008928bc = cVar5;
      DAT_00991517 = cVar5;
      DAT_009915af = cVar5;
      DAT_009915ef = cVar5;
    }
    DAT_00895dcd = param_1;
  }
  return;
}
