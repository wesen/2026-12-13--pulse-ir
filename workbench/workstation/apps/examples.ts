export const counter = `const { app, ui, act, t } = PatchSDK
publish(app("local.counter").title("Counter").version("1.0.0")
 .window("main", { title:"Counter", width:360, height:260 })
 .ui("main", ui.model("main")
   .state({ count:t.u32 }, { count:0 })
   .on("up",act.event(t.unit).run(b =>
     b.set("count",b.get("count").add(1))))
   .view(v => v.column("root", {}, [
     v.text("count", v.get("count").formatInt()),
     v.button("plus","Increment").on("click","up")
   ])))
 .build())`
export const inventory = `const { app,ui,act,t }=PatchSDK
const row=t.record({id:t.u32,name:t.string(80)})
const rows=t.list(row,100)
const form=ui.model("inventory")
 .state({text:t.string(80),rows,doc:t.string(64),rev:t.u32,next:t.u32,filter:t.string(80),status:t.string(256)},
  {text:"",doc:"",rev:0,next:3,filter:"",rows:[{id:1,name:"Synth cable"},{id:2,name:"Headphones"}],status:"Ready"})
for(const key of ["text","filter"]) form.on(key,act.event(t.record({value:t.string(80)}))
 .run(b=>b.set(key,b.event.field("value"))))
form.on("add",act.event(t.unit).run(b=>{
 b.if(b.get("text").length().gt(0), c=>{
   c.set("rows",c.get("rows").append({name:c.get("text"),id:c.get("next")}))
   c.set("next",c.get("next").add(1))
   c.set("text","")
 })
})).on("delete",act.event(row).run(b=>{
 b.request(b.cap("dialog"),"confirm",{message:"Remove item?"},
   {ok:"confirmed",error:"error",capture:b.event})
})).on("confirmed",act.reply("dialogs/1","confirm",row).run(b=>{
 b.if(b.result.field("confirmed"),c=>{
   const all=c.get("rows")
   c.each(all,100,(d,item,i)=>d.if(item.field("id").eq(d.capture.field("id")),
     e=>e.set("rows",e.get("rows").remove(i))))
 })
})).on("error",act.failure(t.unit).run(b=>b.set("status",b.event.field("message"))))
form.on("save",act.event(t.unit).run(b=>{
 const opts={ok:"saved",error:"error"}
 const text=b.get("rows").json()
 b.if(b.get("doc").eq(""),c=>c.request(c.cap("storage"),"createFile",{name:"Inventory.json",text},opts),
 c=>c.request(c.cap("storage"),"write",{id:c.get("doc"),expectedRev:c.get("rev"),text},opts))
})).on("saved",act.reply("directory/1","createFile",t.unit).run(b=>{
 b.set("doc",b.result.field("id"));b.set("rev",b.result.field("contentRev"));b.set("status","Saved")
})).on("load",act.event(t.unit).run(b=>b.request(b.cap("storage"),"resolve",{base:"root",path:"Inventory.json"},{ok:"listed",error:"error"})))
.on("listed",act.reply("directory/1","list",t.unit).run(b=>{
 b.request(b.cap("storage"),"readText",{id:b.result.field("id")},{ok:"loaded",error:"error"})
})).on("loaded",act.reply("directory/1","readText",t.unit).run(b=>{
 b.set("rows",b.result.field("text").parse())
 b.set("doc",b.result.field("id"));b.set("rev",b.result.field("contentRev"));b.set("status","Loaded")
 b.each(b.get("rows"),100,(c,r)=>c.if(r.field("id").gte(c.get("next")),d=>d.set("next",r.field("id").add(1))))
}))
form.view(v=>v.column("content",{},[
 v.text("heading","Inventory"),
 v.row("entry",{},[v.input("item",v.get("text"),{label:"New item",max:80}).on("change","text").on("submit","add"),
   v.button("add","Add").on("click","add")]),
 v.input("filter",v.get("filter"),{label:"Filter",max:80}).on("change","filter"),
 v.list("items",v.get("rows"),{keyBy:"id",max:100,item:r=>
   v.when(r.field("name").lower().contains(v.get("filter").lower()),v.row("item",{},[
     v.text("label",r.field("name")),v.button("remove","Remove").on("click","delete",r)
   ]))}),
 v.row("actions",{},[v.button("save","Save").on("click","save"),v.button("load","Load").on("click","load"),v.text("status",v.get("status"))])
]))
publish(app("local.inventory").title("Inventory")
 .window("main",{title:"Inventory"})
 .require("storage",{iface:"directory/1",source:"builtin:files",rights:["resolve","readText","createFile","write"]})
 .require("dialog",{iface:"dialogs/1",source:"builtin:dialogs",rights:["confirm"]})
 .ui("main",form).build())`
export const examples = { Counter: counter, Inventory: inventory }
