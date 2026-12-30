#include "../original.h"

// 00404640
/* Read data/smoke.txt: socket corrections for Red, Yellow and Green huts and towers */

void load_smoke_offsets(void)

{
  char cVar1;
  byte bVar2;
  int iVar3;
  char *pcVar4;
  uint uVar5;
  int iVar6;
  byte *_Src;
  byte *pbVar7;
  short *psVar8;
  struct __attribute__((packed)) { short local_14; short local_12; short local_10[2]; int local_c; int local_8; int local_4; } frame_14;

  iVar6 = 0;
  psVar8 = smoke_offsets;
  for (iVar3 = 0xb4; _Src = (byte *)big_temp_buffer, iVar3 != 0; iVar3 = iVar3 + -1) {
    psVar8[0] = 0;
    psVar8[1] = 0;
    psVar8 = psVar8 + 2;
  }
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,s_data_smoke_txt_00599870);
  iVar3 = read_file_to_mem(global_string_buffer,_Src,0xfffffff,&frame_14.local_c);
  if (iVar3 == 0) {
    for (pcVar4 = (char *)_Src; pcVar4 < (char *)(frame_14.local_c + (int)_Src); pcVar4 = pcVar4 + 1) {
      if (*pcVar4 == '\n') {
        *pcVar4 = '\0';
      }
    }
    uVar5 = 0xffffffff;
    pcVar4 = &DAT_00599868;
    do {
      if (uVar5 == 0) break;
      uVar5 = uVar5 - 1;
      cVar1 = *pcVar4;
      pcVar4 = pcVar4 + 1;
    } while (cVar1 != '\0');
    pbVar7 = (byte *)(frame_14.local_c + (int)_Src);
    for (; _Src < pbVar7; _Src = _Src + 1) {
      iVar3 = _iswctype((ushort)*_Src,8);
      while (iVar3 != 0) {
        _Src = _Src + 1;
        iVar3 = _iswctype((ushort)*_Src,8);
      }
      if ((((*_Src != 0x23) && (*_Src == 0x53)) && (_Src[1] == 0x4d)) &&
         (((_Src[2] == 0x4f && (_Src[3] == 0x4b)) && (_Src[4] == 0x45)))) {
        _Src = _Src + (~uVar5 - 1);
        iVar3 = _sscanf((char *)_Src,s__d__d__d__d__d_00599858,&frame_14.local_8,&frame_14.local_4,&frame_14.local_14,&frame_14.local_12
                        ,frame_14.local_10);
        if (iVar3 == 5) {
          iVar3 = frame_14.local_8 * 4 + frame_14.local_4;
          iVar6 = iVar6 + 1;
          smoke_offsets[iVar3 * 3] = frame_14.local_14;
          smoke_offsets[iVar3 * 3 + 1] = frame_14.local_12;
          smoke_offsets[iVar3 * 3 + 2] = frame_14.local_10[0];
        }
      }
      bVar2 = *_Src;
      while (bVar2 != 0) {
        _Src = _Src + 1;
        bVar2 = *_Src;
      }
    }
  }
  return;
}
