export async function compress(file:File){
  if(file.size>12000000||!/^image\/(jpeg|webp|png)$/.test(file.type))throw new Error('400')
  const image=await createImageBitmap(file)
  const ratio=Math.min(1,1700/Math.max(image.width,image.height))
  const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*ratio);canvas.height=Math.round(image.height*ratio)
  canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);image.close()
  return canvas.toDataURL('image/jpeg',.82).split(',')[1]
}
