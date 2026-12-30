#include "../original.h"

// 00479dd0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Merge type-2 pan bits and set fast pan on repeated direction */

void merge_camera_input(ushort param_1,uint param_2,uint param_3)

{
  bool bVar1;

  bVar1 = false;
  switch(param_1) {
  case 2:
    if ((char)rddata_chunk_data_0089798d.type == '\0') {
      PART(rddata_chunk_data_0089798d.type,0,1) = (char)param_1;
    }
    if ((param_2 & PART(rddata_chunk_data_0089798d.type,1,1)) != 0) {
      PART(rddata_chunk_data_0089798d.type,1,1) = PART(rddata_chunk_data_0089798d.type,1,1) | 0x40;
    }
    PART(rddata_chunk_data_0089798d.type,1,1) = PART(rddata_chunk_data_0089798d.type,1,1) | (byte)param_2;
    goto LAB_00479e40;
  default:
    if ((char)rddata_chunk_data_0089798d.type != '\0') goto LAB_00479e40;
    break;
  case 0x23:
  case 0x25:
  case 0x6a:
  case 0x6c:
    break;
  case 0x6b:
    if (((char)rddata_chunk_data_0089798d.type == 'j') ||
       ((char)rddata_chunk_data_0089798d.type == 'l')) goto LAB_00479e40;
  }
  bVar1 = true;
LAB_00479e40:
  if (bVar1) {
    PART(rddata_chunk_data_0089798d,2,4) = param_2;
    ram0x00897993 = param_3;
    PART(rddata_chunk_data_0089798d.type,0,1) = (char)param_1;
  }
  return;
}
