#include "../original.h"

// 0050f010
/* Move the ground from start to end of a land bridge, four corners wide */

void __cdecl
shape_land_bridge(T_object *object,ushort start_cell,ushort end_cell,sbyte across_x,int across_y)

{
  char cVar1;
  char cVar2;
  bool bVar3;
  int iVar4;
  ushort y;
  ushort x;
  byte local_12;
  byte bStack_11;
  char local_10;
  char cStack_f;
  byte bStack_e;
  byte bStack_d;

  x = (start_cell & 0xfe) << 8;
  y = (start_cell >> 8 & 0xfe) << 8;
  iVar4 = calc_point_height(x,y);
  bVar3 = false;
  iVar4 = (int)(short)iVar4;
  do {
    cStack_f = (char)(start_cell >> 8);
    local_10 = (char)start_cell;
    move_bridge_corner(object,start_cell,object->tribe,(int)*(short *)&object->field_0x6c,iVar4);
    move_bridge_corner(object,CONCAT11(cStack_f + (char)across_y,local_10 + across_x),object->tribe,
                       (int)*(short *)&object->field_0x6c,iVar4);
    cVar1 = local_10 + across_x + across_x;
    cVar2 = cStack_f + (char)across_y + (char)across_y;
    move_bridge_corner(object,CONCAT11(cVar2,cVar1),object->tribe,(int)*(short *)&object->field_0x6c
                       ,iVar4);
    move_bridge_corner(object,CONCAT11(cVar2 + (char)across_y * -3,cVar1 + across_x * -3),
                       object->tribe,(int)*(short *)&object->field_0x6c,iVar4);
    iVar4 = iVar4 + *(int *)&object->field_0x7e;
    if (across_y == 0) {
      x = x + *(short *)&object->field_0x82;
      bStack_e = (byte)(x >> 8) & 0xfe;
      bStack_d = cStack_f + object->field_0x7a;
      bStack_11 = (byte)(end_cell >> 8);
      local_12 = bStack_11 ^ bStack_d;
    }
    else {
      y = y + *(short *)&object->field_0x82;
      bStack_d = (byte)(y >> 8) & 0xfe;
      bStack_e = local_10 + object->field_0x7a;
      local_12 = (byte)end_cell;
      local_12 = local_12 ^ bStack_e;
    }
    if ((local_12 & 0xfe) == 0) {
      bVar3 = true;
    }
    start_cell = CONCAT11(bStack_d,bStack_e);
  } while (!bVar3);
  move_bridge_corner(object,CONCAT11(bStack_d,bStack_e),object->tribe,
                     (int)*(short *)&object->field_0x6c,iVar4);
  move_bridge_corner(object,CONCAT11(bStack_d + (char)across_y,bStack_e + across_x),object->tribe,
                     (int)*(short *)&object->field_0x6c,iVar4);
  cVar1 = bStack_e + across_x + across_x;
  cVar2 = bStack_d + (char)across_y + (char)across_y;
  move_bridge_corner(object,CONCAT11(cVar2,cVar1),object->tribe,(int)*(short *)&object->field_0x6c,
                     iVar4);
  move_bridge_corner(object,CONCAT11(cVar2 + (char)across_y * -3,cVar1 + across_x * -3),
                     object->tribe,(int)*(short *)&object->field_0x6c,iVar4);
  return;
}
