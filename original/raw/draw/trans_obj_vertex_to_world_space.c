#include "../original.h"

// 00470780
void __cdecl
trans_obj_vertex_to_world_space(T_object *object,T_coords_short_3 *out_coords,int vetrex_index)

{
  T_pnts0_struct *ppVar1;
  ushort uVar2;
  short sVar3;
  undefined2 uVar4;
  undefined2 uVar5;
  T_objs0_struct *poVar6;
  int iVar7;
  int iVar8;
  uint uVar9;
  uint uVar10;
  int iVar11;
  short local_2c;
  short sStack_2a;
  T_matrix3x3 local_24;

  poVar6 = objs0_mem;
  if ((object->render_flags & 8) == 0) {
    uVar9 = (uint)(short)object->sprite;
  }
  else {
    uVar9 = (uint)morph0_mem[object->morph * 4 + 1].obj_index_2;
  }
  uVar2 = object->angle;
  uVar4 = object->x;
  uVar5 = object->y;
  sVar3 = object->height;
  if ((object->render_flags & 0x200) == 0) {
    uVar10 = objs0_mem[uVar9].scale;
  }
  else {
    uVar10 = *(uint *)&object->field_0x68;
  }
  set_identity_matrix(&local_24);
  rotate_matrix_x(*(ushort *)&object->field_0x6c,&local_24);
  rotate_matrix_z(*(ushort *)&object->field_0x6e,&local_24);
  rotate_basis(&local_24,-uVar2,'\x02');
  ppVar1 = poVar6[uVar9].pnts0_ptr + vetrex_index;
  iVar7 = (int)((int)ppVar1->x * uVar10) >> 8;
  iVar8 = (int)((int)ppVar1->y * uVar10) >> 8;
  iVar11 = (int)((int)ppVar1->z * uVar10) >> 8;
  out_coords->x =
       (short)((int)(iVar11 * local_24.a2 + iVar8 * local_24.a1 + iVar7 * local_24.a0) >> 0xe) * 2 +
       uVar4;
  out_coords->y =
       (short)((int)(iVar11 * local_24.c2 + iVar8 * local_24.c1 + iVar7 * local_24.c0) >> 0xe) * 2 +
       uVar5;
  out_coords->z =
       (short)((int)(iVar11 * local_24.b2 + iVar8 * local_24.b1 + iVar7 * local_24.b0) >> 0xe) +
       sVar3;
  return;
}
