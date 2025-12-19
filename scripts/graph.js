// Класс для визуализации графа цепочек крафта
class CraftingGraph {
    constructor(selector, data) {
        this.container = d3.select(selector);
        this.data = data;
        this.svg = this.container.append('g');
        this.zoom = d3.zoom();
        this.currentChain = null;
        
        this.initGraph();
    }
    
    initGraph() {
        const width = this.container.node().parentNode.clientWidth;
        const height = this.container.node().parentNode.clientHeight;
        
        // Очистка контейнера
        this.container.selectAll('*').remove();
        
        // Создание SVG
        this.svg = this.container
            .attr('width', width)
            .attr('height', height)
            .append('g');
        
        // Настройка zoom
        this.zoom
            .scaleExtent([0.1, 4])
            .on('zoom', (event) => {
                this.svg.attr('transform', event.transform);
            });
        
        this.container.call(this.zoom);
        
        // Инициализация графа
        this.graph = new dagreD3.graphlib.Graph()
            .setGraph({
                rankdir: 'LR',
                nodesep: 50,
                edgesep: 20,
                ranksep: 100
            })
            .setDefaultEdgeLabel(() => ({}));
    }
    
    renderChain(chain, startItem) {
        if (!chain) return;
        
        this.currentChain = chain;
        this.clear();
        
        // Добавление узлов
        chain.nodes.forEach((node, id) => {
            if (node.type === 'item') {
                this.addItemNode(id, node);
            } else if (node.type === 'recipe') {
                this.addRecipeNode(id, node);
            }
        });
        
        // Добавление связей
        chain.edges.forEach(edge => {
            this.addEdge(edge.from, edge.to, edge);
        });
        
        // Расчет расположения
        const render = new dagreD3.render();
        render(this.svg, this.graph);
        
        // Добавление интерактивности
        this.addInteractivity();
        
        // Центрирование на стартовом элементе
        this.centerOnNode(startItem.id);
    }
    
    addItemNode(id, nodeData) {
        const item = this.data.items.get(id);
        const rankColor = this.getRankColor(nodeData.rank);
        
        const html = `
            <div class="graph-node item-node" data-id="${id}">
                <div class="node-header" style="background-color: ${rankColor}">
                    <span class="node-title">${nodeData.name}</span>
                </div>
                <div class="node-content">
                    <div class="node-icon"></div>
                    <div class="node-info">
                        <small>${this.getRankName(nodeData.rank)}</small>
                        <small>Глубина: ${nodeData.depth}</small>
                    </div>
                </div>
            </div>
        `;
        
        this.graph.setNode(id, {
            label: html,
            labelType: 'html',
            shape: 'rect',
            width: 150,
            height: 100,
            style: `fill: #2c3e50; stroke: ${rankColor}; stroke-width: 2px;`,
            rx: 5,
            ry: 5
        });
    }
    
    addRecipeNode(id, nodeData) {
        const recipeType = nodeData.recipeType === 'craft' ? 'Крафт' : 'Бартер';
        const recipeColor = nodeData.recipeType === 'craft' ? '#3498db' : '#e74c3c';
        
        const ingredients = nodeData.recipe.ingredients 
            ? nodeData.recipe.ingredients.map(i => i.item).slice(0, 3).join(', ') 
            : 'Нет ингредиентов';
        
        const html = `
            <div class="graph-node recipe-node" data-id="${id}" data-recipe-type="${nodeData.recipeType}">
                <div class="node-header" style="background-color: ${recipeColor}">
                    <span class="node-title">${recipeType}</span>
                </div>
                <div class="node-content">
                    <div class="node-info">
                        <small>${ingredients}</small>
                        ${nodeData.recipe.energy ? `<small>Энергия: ${nodeData.recipe.energy}</small>` : ''}
                    </div>
                </div>
            </div>
        `;
        
        this.graph.setNode(id, {
            label: html,
            labelType: 'html',
            shape: 'rect',
            width: 180,
            height: 80,
            style: `fill: #34495e; stroke: ${recipeColor}; stroke-width: 2px;`,
            rx: 5,
            ry: 5
        });
    }
    
    addEdge(fromId, toId, edgeData) {
        const edgeStyle = {
            'stroke': edgeData.type === 'produces' ? '#2ecc71' : '#e74c3c',
            'stroke-width': 2,
            'fill': 'none'
        };
        
        if (edgeData.type === 'produces') {
            edgeStyle['stroke-dasharray'] = '5,5';
        }
        
        this.graph.setEdge(fromId, toId, {
            label: edgeData.amount ? `x${edgeData.amount}` : '',
            style: edgeStyle,
            arrowhead: 'vee',
            arrowheadStyle: 'fill: #3498db'
        });
    }
    
    addInteractivity() {
        // Обработчики для узлов предметов
        this.svg.selectAll('.item-node')
            .on('click', (event, d) => {
                const nodeId = event.currentTarget.dataset.id;
                this.showItemDetails(nodeId);
            })
            .on('mouseenter', function() {
                d3.select(this).style('filter', 'brightness(1.2)');
            })
            .on('mouseleave', function() {
                d3.select(this).style('filter', 'brightness(1)');
            });
        
        // Обработчики для узлов рецептов
        this.svg.selectAll('.recipe-node')
            .on('click', (event, d) => {
                const nodeId = event.currentTarget.dataset.id;
                this.showRecipeDetails(nodeId);
            })
            .on('mouseenter', function() {
                d3.select(this).style('filter', 'brightness(1.2)');
            })
            .on('mouseleave', function() {
                d3.select(this).style('filter', 'brightness(1)');
            });
    }
    
    showItemDetails(itemId) {
        const item = this.data.items.get(itemId);
        if (!item) return;
        
        const detailsContent = document.getElementById('detailsContent');
        detailsContent.innerHTML = `
            <h4>${item.name.lines?.ru || item.name}</h4>
            <p><strong>ID:</strong> ${item.id}</p>
            <p><strong>Ранг:</strong> ${this.getRankName(item.color)}</p>
            <p><strong>Категория:</strong> ${item.category || 'Не указана'}</p>
            
            ${item.infoBlocks ? `
                <div class="item-stats">
                    ${item.infoBlocks.map(block => `
                        <div class="info-block">
                            ${block.elements ? block.elements.map(element => `
                                <div class="info-element">
                                    ${element.key ? `<span class="info-key">${element.key.lines?.ru || element.key}:</span>` : ''}
                                    ${element.value ? `<span class="info-value">${element.value.lines?.ru || element.value}</span>` : ''}
                                    ${element.name ? `<span class="info-name">${element.name.lines?.ru || element.name}: ${element.value}</span>` : ''}
                                </div>
                            `).join('') : ''}
                        </div>
                    `).join('')}
                </div>
            ` : ''}
            
            <div class="item-actions">
                <button class="btn-small" onclick="app.selectItem('${itemId}')">Выбрать</button>
                <button class="btn-small" onclick="app.analyzeChain()">Анализировать</button>
            </div>
        `;
        
        document.getElementById('detailsPanel').classList.add('active');
    }
    
    showRecipeDetails(recipeNodeId) {
        const node = this.currentChain?.nodes.get(recipeNodeId);
        if (!node || node.type !== 'recipe') return;
        
        const recipe = node.recipe;
        const recipeContent = document.getElementById('recipeContent');
        
        let html = `
            <h4>${node.recipeType === 'craft' ? 'Рецепт крафта' : 'Рецепт бартера'}</h4>
            
            ${recipe.bench ? `<p><strong>Верстак:</strong> ${recipe.bench}</p>` : ''}
            ${recipe.category ? `<p><strong>Категория:</strong> ${recipe.category.lines?.ru || recipe.category}</p>` : ''}
            ${recipe.subcategory ? `<p><strong>Подкатегория:</strong> ${recipe.subcategory.lines?.ru || recipe.subcategory}</p>` : ''}
            ${recipe.energy ? `<p><strong>Энергия:</strong> ${recipe.energy}</p>` : ''}
        `;
        
        if (recipe.requirements) {
            html += `<h5>Требования:</h5>`;
            if (recipe.requirements.perks) {
                html += `<p><strong>Навыки:</strong> ${JSON.stringify(recipe.requirements.perks)}</p>`;
            }
            if (recipe.requirements.features) {
                html += `<p><strong>Улучшения:</strong> ${recipe.requirements.features.join(', ')}</p>`;
            }
        }
        
        if (recipe.ingredients) {
            html += `<h5>Ингредиенты:</h5><ul>`;
            recipe.ingredients.forEach(ing => {
                const item = this.data.items.get(ing.item);
                html += `<li>${item ? item.name.lines?.ru || item.name : ing.item}: ${ing.amount} шт.</li>`;
            });
            html += `</ul>`;
        }
        
        if (recipe.result) {
            const result = Array.isArray(recipe.result) ? recipe.result[0] : recipe;
            const resultItem = this.data.items.get(result.item);
            html += `
                <h5>Результат:</h5>
                <p>${resultItem ? resultItem.name.lines?.ru || resultItem.name : result.item}: ${result.amount || 1} шт.</p>
            `;
        }
        
        if (recipe.settlementRequiredLevel) {
            html += `<p><strong>Требуемый уровень поселения:</strong> ${recipe.settlementRequiredLevel}</p>`;
        }
        
        if (recipe.offers) {
            html += `<h5>Предложения:</h5>`;
            recipe.offers.forEach(offer => {
                html += `<p><strong>Валюта:</strong> ${offer.currency}</p>`;
                if (offer.requiredItems) {
                    html += `<ul>`;
                    offer.requiredItems.forEach(req => {
                        const item = this.data.items.get(req.item);
                        html += `<li>${item ? item.name.lines?.ru || item.name : req.item}: ${req.amount} шт.</li>`;
                    });
                    html += `</ul>`;
                }
            });
        }
        
        recipeContent.innerHTML = html;
        document.getElementById('recipePanel').classList.add('active');
    }
    
    centerOnNode(nodeId) {
        // TODO: Реализовать центрирование на конкретном узле
        this.center();
    }
    
    center() {
        const width = this.container.attr('width');
        const height = this.container.attr('height');
        
        const transform = d3.zoomIdentity
            .translate(width / 2, height / 2)
            .scale(0.8)
            .translate(-width / 2, -height / 2);
        
        this.container.transition().duration(500).call(this.zoom.transform, transform);
    }
    
    zoomIn() {
        this.container.transition().duration(300).call(this.zoom.scaleBy, 1.2);
    }
    
    zoomOut() {
        this.container.transition().duration(300).call(this.zoom.scaleBy, 0.8);
    }
    
    clear() {
        this.graph = new dagreD3.graphlib.Graph()
            .setGraph({
                rankdir: 'LR',
                nodesep: 50,
                edgesep: 20,
                ranksep: 100
            })
            .setDefaultEdgeLabel(() => ({}));
        
        this.svg.selectAll('*').remove();
    }
    
    getRankColor(rankColor) {
        const colorMap = {
            'DEFAULT': '#95a5a6',
            'RANK_NEWBIE': '#2ecc71',
            'RANK_STALKER': '#3498db',
            'RANK_VETERAN': '#9b59b6',
            'RANK_MASTER': '#e74c3c',
            'RANK_LEGEND': '#f39c12'
        };
        
        return colorMap[rankColor] || '#95a5a6';
    }
    
    getRankName(rankColor) {
        const rankMap = {
            'DEFAULT': 'Обычный',
            'RANK_NEWBIE': 'Новичок',
            'RANK_STALKER': 'Сталкер',
            'RANK_VETERAN': 'Ветеран',
            'RANK_MASTER': 'Мастер',
            'RANK_LEGEND': 'Легенда'
        };
        
        return rankMap[rankColor] || 'Неизвестно';
    }
}